/**
 * Channel management + platform-admin tools.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { db, FieldValue, Timestamp } = require('./lib/firebase')
const { requireAuth, requireAdmin, requireMember, requireString } = require('./lib/guard')
const { encrypt } = require('./lib/crypto')
const { TOKEN_ENC_KEY } = require('./lib/config')
const { graph } = require('./meta/graph')
const { PLANS } = require('./plans')

exports.disconnectChannel = onCall(async (request) => {
  const uid = requireAuth(request)
  const { companyId, channelId } = request.data || {}
  const { companyRef } = await requireMember(uid, companyId, 'admin')
  const chRef = companyRef.collection('channels').doc(requireString(channelId, 'channelId', 128))
  const ch = await chRef.get()
  if (!ch.exists) throw new HttpsError('not-found', 'Channel not found.')

  const batch = db.batch()
  batch.update(chRef, { status: 'disconnected', disconnectedAt: FieldValue.serverTimestamp() })
  batch.delete(db.collection('channelSecrets').doc(`${companyId}_${channelId}`))
  if (ch.data().platform === 'whatsapp') batch.delete(db.collection('waNumbers').doc(ch.data().externalId))
  await batch.commit()
  return { ok: true }
})

/**
 * Pilot / pre-Tech-Provider onboarding: SMART staff connect a customer's
 * WhatsApp Cloud API number using a system-user token from the customer's
 * Meta Business account (with whatsapp_business_messaging + management).
 */
exports.adminConnectWhatsApp = onCall({ secrets: [TOKEN_ENC_KEY] }, async (request) => {
  requireAdmin(request)
  const { companyId, phoneNumberId, wabaId, accessToken } = request.data || {}
  requireString(companyId, 'companyId', 128)
  const pnId = requireString(phoneNumberId, 'phoneNumberId', 64)
  const waba = requireString(wabaId, 'wabaId', 64)
  const token = requireString(accessToken, 'accessToken', 1000)

  const companyRef = db.collection('companies').doc(companyId)
  if (!(await companyRef.get()).exists) throw new HttpsError('not-found', 'Company not found.')

  const existing = await db.collection('waNumbers').doc(pnId).get()
  if (existing.exists && existing.data().companyId !== companyId) {
    throw new HttpsError('already-exists', 'This number is already connected to another company.')
  }

  let info
  try {
    info = await graph('GET', `/${pnId}`, { fields: 'display_phone_number,verified_name' }, { bearer: token })
    // Subscribe our app to this WhatsApp Business Account so messages reach the webhook.
    await graph('POST', `/${waba}/subscribed_apps`, {}, { bearer: token })
  } catch (e) {
    throw new HttpsError('failed-precondition', `Meta rejected the number/token: ${e.message}`)
  }

  const chId = `wa_${pnId}`
  const batch = db.batch()
  batch.set(companyRef.collection('channels').doc(chId), {
    platform: 'whatsapp', externalId: pnId, wabaId: waba,
    name: `${info.verified_name || 'WhatsApp'} (${info.display_phone_number || pnId})`,
    status: 'connected', lastError: null, connectedAt: FieldValue.serverTimestamp(),
  })
  batch.set(db.collection('channelSecrets').doc(`${companyId}_${chId}`), {
    companyId, channelId: chId, tokenEnc: encrypt(token), tokenType: 'system_user', updatedAt: FieldValue.serverTimestamp(),
  })
  batch.set(db.collection('waNumbers').doc(pnId), { companyId, channelId: chId })
  const digits = String(info.display_phone_number || '').replace(/[^\d]/g, '')
  if (digits) batch.update(companyRef, { whatsappNumber: digits })
  await batch.commit()
  return { channelId: chId, name: info.verified_name, phone: info.display_phone_number }
})

/** Manual billing: activate / extend / suspend a company's plan. */
exports.adminSetPlan = onCall(async (request) => {
  requireAdmin(request)
  const { companyId, plan, planStatus, trialDays } = request.data || {}
  if (!PLANS[plan]) throw new HttpsError('invalid-argument', 'Unknown plan.')
  if (!['active', 'expired', 'suspended'].includes(planStatus)) throw new HttpsError('invalid-argument', 'Bad planStatus.')
  const update = { plan, planStatus, planUpdatedAt: FieldValue.serverTimestamp() }
  if (plan === 'trial' && Number(trialDays) > 0) {
    update.trialEndsAt = Timestamp.fromMillis(Date.now() + Number(trialDays) * 86400 * 1000)
  }
  await db.collection('companies').doc(requireString(companyId, 'companyId', 128)).update(update)
  return { ok: true }
})

/** Admin overview: every client company (newest first) for the platform-admin page. */
exports.adminFindCompanies = onCall(async (request) => {
  requireAdmin(request)
  const snap = await db.collection('companies').orderBy('createdAt', 'desc').limit(1000).get()
  const q = String(request.data?.query || '').toLowerCase().trim()
  const ms = (ts) => (ts?.toMillis ? ts.toMillis() : null)
  return {
    companies: snap.docs
      .map((d) => {
        const c = d.data()
        return {
          id: d.id, name: c.name || '', plan: c.plan, planStatus: c.planStatus, ownerId: c.ownerId,
          city: c.city || '', industry: c.industry || '', whatsappNumber: c.whatsappNumber || '',
          createdAt: ms(c.createdAt), trialEndsAt: ms(c.trialEndsAt),
        }
      })
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.id === q || c.city.toLowerCase().includes(q)),
  }
})
