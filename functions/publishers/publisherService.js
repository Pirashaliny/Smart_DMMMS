const admin = require('firebase-admin')
const facebook  = require('./facebook')
const instagram = require('./instagram')
const tiktok    = require('./tiktok')
const youtube   = require('./youtube')
const linkedin  = require('./linkedin')

const db = admin.firestore()

const PUBLISHERS = {
  facebook,
  instagram,
  tiktok,
  youtube,
  linkedin,
}

/**
 * Retrieve stored tokens for a platform from Firestore (server-side only).
 * Tokens are stored in a separate `socialTokens` collection with admin-only access.
 */
async function getTokens(companyId, platform) {
  const doc = await db.collection('socialTokens').doc(`${companyId}_${platform}`).get()
  if (!doc.exists) throw new Error(`No tokens found for ${platform}`)
  return doc.data()
}

/**
 * Publish a post to all selected platforms.
 * Returns an object { facebook: { success, postId, error }, ... }
 */
async function publishToAllPlatforms(post) {
  const results = {}

  await Promise.all(
    post.platforms.map(async (platform) => {
      const publisher = PUBLISHERS[platform]
      if (!publisher) {
        results[platform] = { success: false, error: 'Publisher not implemented.' }
        return
      }

      try {
        const tokens = await getTokens(post.companyId, platform)
        const result = await publisher.publish(post, tokens)
        results[platform] = { success: true, ...result }
      } catch (err) {
        results[platform] = { success: false, error: err.message }
      }
    }),
  )

  return results
}

/** Callable version: publish a single post immediately. */
async function publishPostNow(postId, uid) {
  const doc  = await db.collection('posts').doc(postId).get()
  if (!doc.exists) throw new Error('Post not found.')

  const post = { id: doc.id, ...doc.data() }

  // Verify ownership
  const userDoc = await db.collection('users').doc(uid).get()
  if (userDoc.data()?.companyId !== post.companyId) throw new Error('Unauthorized.')

  await db.collection('posts').doc(postId).update({ status: 'publishing' })
  const results = await publishToAllPlatforms(post)
  const allOk   = Object.values(results).every((r) => r.success)

  await db.collection('posts').doc(postId).update({
    status:      allOk ? 'published' : 'failed',
    publishedAt: admin.firestore.FieldValue.serverTimestamp(),
    results,
  })

  return { success: allOk, results }
}

/** Callable version: retry a failed post. */
async function retryPost(postId, uid) {
  await db.collection('posts').doc(postId).update({
    status:     'scheduled',
    retryCount: 0,
    scheduledAt: admin.firestore.Timestamp.fromMillis(Date.now() + 60 * 1000), // 1 min from now
  })
  return { queued: true }
}

module.exports = { publishToAllPlatforms, publishPostNow, retryPost }
