const axios = require('axios')

const GRAPH_API = 'https://graph.facebook.com/v19.0'

/**
 * Publish to an Instagram Business/Creator account.
 * Requires: Instagram account linked to a Facebook Page.
 * Media must be accessible via a public URL.
 *
 * @param {object} post   – Firestore post document
 * @param {object} tokens – { igUserId, accessToken }
 */
async function publish(post, tokens) {
  const { igUserId, accessToken } = tokens

  if (!post.mediaUrls?.[0]) throw new Error('Instagram requires at least one media item.')

  // Step 1: Create a media container
  const containerParams = {
    access_token: accessToken,
    caption: post.caption,
  }

  if (post.mediaType === 'video') {
    containerParams.media_type = 'REELS'
    containerParams.video_url  = post.mediaUrls[0]
  } else {
    containerParams.image_url = post.mediaUrls[0]
  }

  const containerRes = await axios.post(
    `${GRAPH_API}/${igUserId}/media`,
    containerParams,
  )
  const containerId = containerRes.data.id

  // Step 2: Wait for the container to be ready (for videos, polling may be needed)
  if (post.mediaType === 'video') {
    await waitForContainer(igUserId, containerId, accessToken)
  }

  // Step 3: Publish the container
  const publishRes = await axios.post(`${GRAPH_API}/${igUserId}/media_publish`, {
    creation_id:  containerId,
    access_token: accessToken,
  })

  return { postId: publishRes.data.id }
}

async function waitForContainer(igUserId, containerId, accessToken, maxAttempts = 10) {
  for (let i = 0; i < maxAttempts; i++) {
    await sleep(5000)
    const res = await axios.get(`https://graph.facebook.com/v19.0/${containerId}`, {
      params: { fields: 'status_code', access_token: accessToken },
    })
    if (res.data.status_code === 'FINISHED') return
    if (res.data.status_code === 'ERROR') throw new Error('Instagram media processing failed.')
  }
  throw new Error('Instagram media container timed out.')
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

module.exports = { publish }
