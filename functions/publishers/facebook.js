const axios = require('axios')

const GRAPH_API = 'https://graph.facebook.com/v19.0'

/**
 * Publish a post to a Facebook Page.
 * @param {object} post   – Firestore post document
 * @param {object} tokens – { pageId, pageAccessToken }
 */
async function publish(post, tokens) {
  const { pageId, pageAccessToken } = tokens

  if (post.mediaType === 'video') {
    // Video upload: requires a two-step process (init + upload)
    // Simplified here — full implementation needs chunked upload
    const res = await axios.post(`${GRAPH_API}/${pageId}/videos`, {
      file_url:     post.mediaUrls[0],
      description:  post.caption,
      access_token: pageAccessToken,
    })
    return { postId: res.data.id }
  }

  if (post.mediaUrls?.length > 0) {
    // Photo post
    const photoRes = await axios.post(`${GRAPH_API}/${pageId}/photos`, {
      url:          post.mediaUrls[0],
      caption:      post.caption,
      published:    true,
      access_token: pageAccessToken,
    })
    return { postId: photoRes.data.post_id || photoRes.data.id }
  }

  // Text-only post
  const res = await axios.post(`${GRAPH_API}/${pageId}/feed`, {
    message:      post.caption,
    access_token: pageAccessToken,
  })
  return { postId: res.data.id }
}

module.exports = { publish }
