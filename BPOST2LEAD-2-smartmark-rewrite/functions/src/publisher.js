/**
 * Publishing engine: schedulePost / cancelPost / retryPost callables and the
 * every-minute runDueJobs scheduler. One job per (post, channel), claimed in a
 * transaction so a post is never published twice.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { onSchedule } = require('firebase-functions/v2/scheduler')
const { db, FieldValue, Timestamp } = require('./lib/firebase')
const { requireAuth, requireMember, requireUsablePlan, requireString } = require('./lib/guard')
const { decrypt } = require('./lib/crypto')
const { TOKEN_ENC_KEY } = require('./lib/config')
const { notify } = require('./lib/notify')
const { limitsFor, isPlanUsable, monthKey } = require('./plans')
const { publishFacebook, publishInstagram } = require('./meta/publish')

const LEASE_MS = 5 * 60 * 1000
const BACKOFF_MIN = [2, 10, 30]          // minutes before attempts 2, 3, 4
const MAX_ATTEMPTS = BACKOFF_MIN.length + 1
const FB_MAX = 63206
const IG_MAX = 2200

const jobId = (postId, channelId) => `${postId}_${channelId}`

/** Caption + optional "Order on WhatsApp" link with the post's tracking code. */
function buildText(post, company) {
  let text = (post.caption || '').trim()
  if (post.hashtags?.length) text += `\n\n${post.hashtags.join(' ')}`
  if (post.waLinkEnabled && company.whatsappNumber && post.trackingCode) {
    const msg = encodeURIComponent(`Hi! I'm interested in this offer #${post.trackingCode}`)
    text += `\n\n🛒 Order on WhatsApp: https://wa.me/${company.whatsappNumber}?text=${msg}`
  }
  return text
}

/** Overall post status from per-channel results. */
function overallStatus(channelIds, results) {
  const states = channelIds.map((id) => results?.[id]?.status || 'queued')
  if (states.every((s) => s === 'published')) return 'published'
  if (states.some((s) => s === 'queued' || s === 'publishing')) return 'publishing'
  if (states.every((s) => s === 'cancelled')) return 'cancelled'
  if (states.some((s) => s === 'published')) return 'partially_published'
  return 'failed'
}

async function validateForPublish(companyRef, post, company) {
  if (!Array.isArray(post.channelIds) || !post.channelIds.length) {
    throw new HttpsError('failed-precondition', 'Select at least one Facebook Page or Instagram account.')
  }
  if (!post.caption?.trim() && !post.mediaUrls?.length) throw new HttpsError('failed-precondition', 'Add a caption or media.')
  const text = buildText(post, company)
  const channels = await Promise.all(post.channelIds.map((id) => companyRef.collection('channels').doc(id).get()))
  for (const ch of channels) {
    if (!ch.exists) throw new HttpsError('failed-precondition', 'A selected account no longer exists. Edit the post.')
    const c = ch.data()
    if (c.status !== 'connected') throw new HttpsError('failed-precondition', `${c.name} needs to be reconnected first.`)
    if (c.platform === 'instagram') {
      if (!post.mediaUrls?.length) throw new HttpsError('failed-precondition', 'Instagram needs at least one image or video.')
      if (text.length > IG_MAX) throw new HttpsError('failed-precondition', `Instagram captions must be under ${IG_MAX} characters.`)
    }
    if (c.platform === 'facebook' && text.length > FB_MAX) throw new HttpsError('failed-precondition', 'Caption is too long for Facebook.')
    if (!['facebook', 'instagram'].includes(c.platform)) throw new HttpsError('failed-precondition', `${c.name} cannot publish posts.`)
  }
}

exports.schedulePost = onCall({ secrets: [TOKEN_ENC_KEY], timeoutSeconds: 300, memory: '512MiB' }, async (request) => {
  const uid = requireAuth(request)
  const { companyId, postId, mode, scheduledAt } = request.data || {}
  const { company, companyRef } = await requireMember(uid, companyId, 'editor')
  requireUsablePlan(company)
  const postRef = companyRef.collection('posts').doc(requireString(postId, 'postId', 128))
  const snap = await postRef.get()
  if (!snap.exists) throw new HttpsError('not-found', 'Post not found.')
  const post = snap.data()
  if (post.status !== 'draft') throw new HttpsError('failed-precondition', 'Only drafts can be scheduled. Cancel it first to edit.')
  await validateForPublish(companyRef, post, company)

  let runAt = Date.now()
  if (mode === 'schedule') {
    runAt = Number(new Date(scheduledAt))
    if (!Number.isFinite(runAt) || runAt < Date.now() + 60 * 1000) {
      throw new HttpsError('invalid-argument', 'Pick a time at least 1 minute in the future.')
    }
    if (runAt > Date.now() + 180 * 86400 * 1000) throw new HttpsError('invalid-argument', 'You can schedule up to 6 months ahead.')
  } else if (mode !== 'now') {
    throw new HttpsError('invalid-argument', 'mode must be "now" or "schedule".')
  }

  // Monthly post limit (counted when scheduled; refunded on cancel).
  const usageRef = companyRef.collection('usage').doc(monthKey())
  const limit = limitsFor(company.plan).posts
  await db.runTransaction(async (tx) => {
    const [u, p] = await Promise.all([tx.get(usageRef), tx.get(postRef)])
    if (p.data().status !== 'draft') throw new HttpsError('aborted', 'Post was already scheduled.')
    if ((u.exists ? u.data().postsScheduled || 0 : 0) >= limit) {
      throw new HttpsError('resource-exhausted', `Your plan allows ${limit} posts per month.`)
    }
    tx.set(usageRef, { postsScheduled: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    const results = {}
    for (const chId of post.channelIds) {
      results[chId] = { status: 'queued' }
      tx.set(db.collection('jobs').doc(jobId(postRef.id, chId)), {
        companyId, postId: postRef.id, channelId: chId,
        runAt: Timestamp.fromMillis(runAt), status: 'queued', attempts: 0,
        createdAt: FieldValue.serverTimestamp(),
      })
    }
    tx.update(postRef, {
      status: mode === 'now' ? 'publishing' : 'scheduled',
      scheduledAt: Timestamp.fromMillis(runAt),
      usageMonth: monthKey(new Date(runAt)),
      results, scheduledBy: uid, updatedAt: FieldValue.serverTimestamp(),
    })
  })

  if (mode === 'now') {
    await Promise.allSettled(post.channelIds.map((chId) => processJob(db.collection('jobs').doc(jobId(postRef.id, chId)))))
  }
  const fresh = (await postRef.get()).data()
  return { status: fresh.status, results: fresh.results }
})

exports.cancelPost = onCall(async (request) => {
  const uid = requireAuth(request)
  const { companyId, postId } = request.data || {}
  const { companyRef } = await requireMember(uid, companyId, 'editor')
  const postRef = companyRef.collection('posts').doc(requireString(postId, 'postId', 128))

  return db.runTransaction(async (tx) => {
    const p = await tx.get(postRef)
    if (!p.exists) throw new HttpsError('not-found', 'Post not found.')
    const post = p.data()
    if (post.status !== 'scheduled') throw new HttpsError('failed-precondition', 'Only scheduled posts can be cancelled.')
    const jobRefs = post.channelIds.map((chId) => db.collection('jobs').doc(jobId(postRef.id, chId)))
    const jobs = await Promise.all(jobRefs.map((r) => tx.get(r)))
    if (jobs.some((j) => j.exists && j.data().status !== 'queued')) {
      throw new HttpsError('failed-precondition', 'Publishing has already started.')
    }
    jobRefs.forEach((r) => tx.delete(r))
    tx.update(postRef, { status: 'draft', results: {}, scheduledAt: null, updatedAt: FieldValue.serverTimestamp() })
    if (post.usageMonth) {
      tx.set(companyRef.collection('usage').doc(post.usageMonth), { postsScheduled: FieldValue.increment(-1) }, { merge: true })
    }
    return { status: 'draft' }
  })
})

exports.retryPost = onCall({ secrets: [TOKEN_ENC_KEY], timeoutSeconds: 300, memory: '512MiB' }, async (request) => {
  const uid = requireAuth(request)
  const { companyId, postId } = request.data || {}
  const { company, companyRef } = await requireMember(uid, companyId, 'editor')
  requireUsablePlan(company)
  const postRef = companyRef.collection('posts').doc(requireString(postId, 'postId', 128))
  const post = (await postRef.get()).data()
  if (!post || !['failed', 'partially_published'].includes(post.status)) {
    throw new HttpsError('failed-precondition', 'Only failed posts can be retried.')
  }
  const failed = post.channelIds.filter((id) => post.results?.[id]?.status === 'failed')
  if (!failed.length) return { status: post.status }
  // Validate just the failed channels.
  await validateForPublish(companyRef, { ...post, channelIds: failed }, company)

  const batch = db.batch()
  for (const chId of failed) {
    batch.set(db.collection('jobs').doc(jobId(postRef.id, chId)), {
      companyId, postId: postRef.id, channelId: chId, runAt: Timestamp.now(),
      status: 'queued', attempts: 0, lastError: null, createdAt: FieldValue.serverTimestamp(),
    })
    batch.update(postRef, { [`results.${chId}`]: { status: 'queued' } })
  }
  batch.update(postRef, { status: 'publishing', updatedAt: FieldValue.serverTimestamp() })
  await batch.commit()
  await Promise.allSettled(failed.map((chId) => processJob(db.collection('jobs').doc(jobId(postRef.id, chId)))))
  return { status: (await postRef.get()).data().status }
})

/** Write one channel's result and recompute the post's overall status. */
async function setResult(job, result) {
  const postRef = db.collection('companies').doc(job.companyId).collection('posts').doc(job.postId)
  await db.runTransaction(async (tx) => {
    const p = await tx.get(postRef)
    if (!p.exists) return
    const post = p.data()
    const results = { ...(post.results || {}), [job.channelId]: result }
    const status = overallStatus(post.channelIds, results)
    const update = { results, status, updatedAt: FieldValue.serverTimestamp() }
    if (status === 'published' || status === 'partially_published') update.publishedAt = FieldValue.serverTimestamp()
    tx.update(postRef, update)
  })
}

/** Claim + publish a single job. Safe to call concurrently: the claim is transactional. */
async function processJob(jobRef) {
  const now = Date.now()
  const claimed = await db.runTransaction(async (tx) => {
    const s = await tx.get(jobRef)
    if (!s.exists) return null
    const j = s.data()
    if (j.status !== 'queued' || j.runAt.toMillis() > now) return null
    tx.update(jobRef, { status: 'running', leaseUntil: Timestamp.fromMillis(now + LEASE_MS), attempts: (j.attempts || 0) + 1 })
    return { ...j, attempts: (j.attempts || 0) + 1 }
  })
  if (!claimed) return

  const companyRef = db.collection('companies').doc(claimed.companyId)
  const fail = async (message, extra = {}) => {
    await jobRef.update({ status: 'failed', lastError: message, finishedAt: FieldValue.serverTimestamp() })
    await setResult(claimed, { status: 'failed', error: message, ...extra })
  }

  try {
    const [companySnap, postSnap, chSnap, secretSnap] = await Promise.all([
      companyRef.get(),
      companyRef.collection('posts').doc(claimed.postId).get(),
      companyRef.collection('channels').doc(claimed.channelId).get(),
      db.collection('channelSecrets').doc(`${claimed.companyId}_${claimed.channelId}`).get(),
    ])
    if (!postSnap.exists) {
      await jobRef.update({ status: 'cancelled', lastError: 'Post deleted.' })
      return
    }
    const company = companySnap.data()
    if (!isPlanUsable(company)) return fail('Plan expired or suspended. Renew to publish.')
    const ch = chSnap.data()
    if (!chSnap.exists || ch.status !== 'connected' || !secretSnap.exists) {
      return fail(`${ch?.name || 'Account'} is not connected. Reconnect it in Channels.`)
    }

    const post = postSnap.data()
    const token = decrypt(secretSnap.data().tokenEnc)
    const text = buildText(post, company)
    const out = ch.platform === 'instagram'
      ? await publishInstagram({ igUserId: ch.externalId, token, text, mediaUrls: post.mediaUrls, mediaType: post.mediaType })
      : await publishFacebook({ pageId: ch.externalId, token, text, mediaUrls: post.mediaUrls, mediaType: post.mediaType })

    await jobRef.update({ status: 'done', finishedAt: FieldValue.serverTimestamp(), lastError: null })
    await setResult(claimed, { status: 'published', externalPostId: out.externalPostId, url: out.url || null, publishedAt: Timestamp.now() })
    await companyRef.collection('usage').doc(monthKey()).set({ postsPublished: FieldValue.increment(1) }, { merge: true })
  } catch (e) {
    const kind = e.kind || 'permanent'
    console.error(`job ${jobRef.id} failed (${kind})`, e.message, e.details || '')
    if (kind === 'transient' && claimed.attempts < MAX_ATTEMPTS) {
      const delay = BACKOFF_MIN[claimed.attempts - 1] * 60 * 1000
      await jobRef.update({ status: 'queued', runAt: Timestamp.fromMillis(Date.now() + delay), lastError: e.message, leaseUntil: null })
      return
    }
    if (kind === 'auth') {
      await companyRef.collection('channels').doc(claimed.channelId).update({ status: 'needs_reauth', lastError: e.message })
      await notify(claimed.companyId, { type: 'error', title: 'Reconnect needed', message: 'Facebook/Instagram access expired. Please reconnect in Channels.', link: '/channels' })
      return fail('Access expired. Reconnect this account, then retry.')
    }
    if (kind === 'uncertain') {
      await notify(claimed.companyId, { type: 'warning', title: 'Please check your page', message: 'We lost connection while publishing. Check whether the post appeared before retrying.', link: '/posts' })
      return fail('Connection lost while publishing. Check your page before retrying.')
    }
    await notify(claimed.companyId, { type: 'error', title: 'Post failed', message: e.message, link: '/posts' })
    return fail(e.message)
  }
}

exports.runDueJobs = onSchedule(
  { schedule: 'every 1 minutes', timeZone: 'Asia/Colombo', secrets: [TOKEN_ENC_KEY], timeoutSeconds: 540, memory: '512MiB' },
  async () => {
    const now = Timestamp.now()
    // 1. Jobs stuck in "running" past their lease: outcome unknown → fail, never re-publish.
    const stale = await db.collection('jobs').where('status', '==', 'running').where('leaseUntil', '<', now).limit(50).get()
    for (const s of stale.docs) {
      await s.ref.update({ status: 'failed', lastError: 'Timed out; outcome unknown.' })
      await setResult(s.data(), { status: 'failed', error: 'Publishing timed out. Check your page before retrying.' })
    }
    // 2. Due jobs.
    const due = await db.collection('jobs').where('status', '==', 'queued').where('runAt', '<=', now).orderBy('runAt').limit(25).get()
    await Promise.allSettled(due.docs.map((d) => processJob(d.ref)))
    if (due.size) console.log(`runDueJobs processed ${due.size} job(s), reaped ${stale.size}`)
  },
)

module.exports.buildText = buildText
module.exports.overallStatus = overallStatus
