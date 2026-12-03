const axios = require('axios')

/**
 * Upload a video to YouTube using the YouTube Data API v3.
 * Requires a resumable upload session.
 *
 * @param {object} post   – Firestore post document
 * @param {object} tokens – { accessToken, refreshToken }
 */
async function publish(post, tokens) {
  const { accessToken } = tokens

  if (!post.mediaUrls?.[0]) throw new Error('YouTube requires a video URL.')
  if (post.mediaType !== 'video') throw new Error('YouTube only supports video posts.')

  // For Firebase Storage URLs: download to buffer, then upload.
  // This simplified version uses the URL-based approach.
  // A full implementation would use the YouTube resumable upload API with the binary.

  // Step 1: Initiate resumable upload
  const initRes = await axios.post(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      snippet: {
        title:       post.caption?.split('\n')[0]?.slice(0, 100) || 'New Video',
        description: post.caption || '',
        tags:        post.hashtags || [],
      },
      status: {
        privacyStatus: 'public', // or 'private' / 'unlisted'
      },
    },
    {
      headers: {
        Authorization:  `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'video/*',
      },
    },
  )

  const uploadUrl = initRes.headers.location
  if (!uploadUrl) throw new Error('YouTube did not return an upload URL.')

  // Step 2: Stream the file from Firebase Storage to YouTube
  const fileRes = await axios.get(post.mediaUrls[0], { responseType: 'stream' })

  const uploadRes = await axios.put(uploadUrl, fileRes.data, {
    headers: {
      'Content-Type': fileRes.headers['content-type'] || 'video/mp4',
    },
    maxContentLength: Infinity,
    maxBodyLength:    Infinity,
  })

  return { videoId: uploadRes.data.id }
}

module.exports = { publish }
