const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const { onSchedule } = require('firebase-functions/v2/scheduler')
const admin = require('firebase-admin')

admin.initializeApp()

const { scheduledPublisher } = require('./scheduler')
const { oauthStart, oauthCallback } = require('./oauth/oauthRouter')
const { publishPostNow, retryPost } = require('./publishers/publisherService')

// ─── Scheduler ───────────────────────────────────────────────────────────────
/** Runs every minute to publish due scheduled posts. */
exports.scheduledPublisher = onSchedule('every 1 minutes', scheduledPublisher)

// ─── OAuth endpoints ──────────────────────────────────────────────────────────
/** Returns the OAuth redirect URL for a platform. */
exports.startOAuth = onCall(async (request) => {
  const { platform, companyId } = request.data
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login required.')
  return oauthStart(platform, companyId, request.auth.uid)
})

/** OAuth callback (HTTP, called by the platform after user grants permission). */
exports.oauthCallback = onRequest(oauthCallback)

// ─── Publishing ───────────────────────────────────────────────────────────────
/** Callable: immediately publish a post. */
exports.publishPostNow = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login required.')
  const { postId } = request.data
  if (!postId) throw new HttpsError('invalid-argument', 'postId is required.')
  return publishPostNow(postId, request.auth.uid)
})

/** Callable: retry a failed post. */
exports.retryPost = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Login required.')
  const { postId } = request.data
  if (!postId) throw new HttpsError('invalid-argument', 'postId is required.')
  return retryPost(postId, request.auth.uid)
})

// ─── WhatsApp Webhook ─────────────────────────────────────────────────────────
const { whatsappWebhook } = require('./whatsapp/webhook')
exports.whatsappWebhook = onRequest(whatsappWebhook)
