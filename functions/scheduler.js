const admin = require('firebase-admin')
const { publishToAllPlatforms } = require('./publishers/publisherService')

const db = admin.firestore()
const MAX_RETRIES = 3

/**
 * Runs every minute via Cloud Scheduler.
 * Finds all posts with status=scheduled AND scheduledAt <= now,
 * then attempts to publish each one.
 */
async function scheduledPublisher() {
  const now = admin.firestore.Timestamp.now()

  const snapshot = await db.collection('posts')
    .where('status', '==', 'scheduled')
    .where('scheduledAt', '<=', now)
    .get()

  if (snapshot.empty) {
    console.log('No posts due for publishing.')
    return
  }

  console.log(`Found ${snapshot.size} post(s) to publish.`)

  const publishPromises = snapshot.docs.map(async (doc) => {
    const post = { id: doc.id, ...doc.data() }
    await publishPost(post)
  })

  await Promise.allSettled(publishPromises)
}

async function publishPost(post) {
  // Mark as publishing to prevent duplicate runs
  await db.collection('posts').doc(post.id).update({ status: 'publishing' })

  try {
    const results = await publishToAllPlatforms(post)

    const allSucceeded = Object.values(results).every((r) => r.success)
    const anySucceeded = Object.values(results).some((r) => r.success)

    await db.collection('posts').doc(post.id).update({
      status:      allSucceeded ? 'published' : (anySucceeded ? 'published' : 'failed'),
      publishedAt: admin.firestore.FieldValue.serverTimestamp(),
      results,
      retryCount:  post.retryCount || 0,
    })

    // Log activity
    await db.collection('activityLogs').add({
      companyId: post.companyId,
      action:    allSucceeded ? 'post_published' : 'post_partial_failure',
      detail:    `Post ${post.id} – ${JSON.stringify(results)}`,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    })

    console.log(`Post ${post.id} publish results:`, results)
  } catch (err) {
    const retryCount = (post.retryCount || 0) + 1
    const nextStatus = retryCount >= MAX_RETRIES ? 'failed' : 'scheduled'

    await db.collection('posts').doc(post.id).update({
      status:     nextStatus,
      retryCount,
      lastError:  err.message,
      // If retrying, reschedule 5 minutes in the future
      ...(nextStatus === 'scheduled' && {
        scheduledAt: admin.firestore.Timestamp.fromMillis(Date.now() + 5 * 60 * 1000),
      }),
    })

    console.error(`Post ${post.id} failed (retry ${retryCount}):`, err.message)
  }
}

module.exports = { scheduledPublisher }
