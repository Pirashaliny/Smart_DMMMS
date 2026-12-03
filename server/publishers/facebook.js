'use strict'
/**
 * Facebook Graph API publisher.
 * publishToFacebook({ pageId, pageToken, message, imageUrl?, videoUrl? })
 *   → returns { postId: string }
 *   → throws FbApiError on failure (never includes the token)
 */
const axios = require('axios')
const { appsecretProof } = require('../lib/appsecretProof')

class FbApiError extends Error {
  constructor(code, subcode, msg) {
    super(`Facebook API error ${code}/${subcode}: ${msg}`)
    this.code    = code
    this.subcode = subcode
    this.fbMsg   = msg
  }
}

function handleFbError(err) {
  const e = err?.response?.data?.error
  if (e) throw new FbApiError(e.code, e.error_subcode ?? null, e.message)
  throw err
}

async function publishToFacebook({ pageId, pageToken, message, imageUrl, videoUrl }) {
  const version = process.env.FB_GRAPH_VERSION || 'v24.0'
  const proof   = appsecretProof(pageToken)

  // ── Video post ──────────────────────────────────────────────────────────────
  if (videoUrl) {
    try {
      const res = await axios.post(
        `https://graph-video.facebook.com/${version}/${pageId}/videos`,
        null,
        {
          params: {
            file_url:      videoUrl,
            description:   message || '',
            access_token:  pageToken,
            appsecret_proof: proof,
          },
        },
      )
      return { postId: res.data.id }
    } catch (err) { handleFbError(err) }
  }

  // ── Image post ──────────────────────────────────────────────────────────────
  if (imageUrl) {
    try {
      const res = await axios.post(
        `https://graph.facebook.com/${version}/${pageId}/photos`,
        null,
        {
          params: {
            url:           imageUrl,
            caption:       message || '',
            access_token:  pageToken,
            appsecret_proof: proof,
          },
        },
      )
      return { postId: res.data.post_id || res.data.id }
    } catch (err) { handleFbError(err) }
  }

  // ── Text post ───────────────────────────────────────────────────────────────
  if (!message) throw new Error('message or media is required')
  try {
    const res = await axios.post(
      `https://graph.facebook.com/${version}/${pageId}/feed`,
      null,
      {
        params: {
          message,
          access_token:  pageToken,
          appsecret_proof: proof,
        },
      },
    )
    return { postId: res.data.id }
  } catch (err) { handleFbError(err) }
}

module.exports = { publishToFacebook, FbApiError }
