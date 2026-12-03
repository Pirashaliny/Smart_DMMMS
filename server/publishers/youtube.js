'use strict'
/**
 * YouTube Data API v3 publisher.
 * publishToYouTube({ channelId, accessToken, message, videoUrl, imageUrl? })
 * YouTube requires a video — image-only posts not supported.
 */
const axios = require('axios')

class YtApiError extends Error {
  constructor(code, msg) {
    super(`YouTube API error ${code}: ${msg}`)
    this.code  = code
    this.ytMsg = msg
  }
}

function handleYtError(err) {
  const e = err?.response?.data?.error
  if (e) throw new YtApiError(e.code, e.message)
  throw err
}

async function publishToYouTube({ accessToken, message, videoUrl, title }) {
  if (!videoUrl) throw new Error('YouTube requires a video URL.')

  const version = 'v3'
  const API = `https://www.googleapis.com/youtube/${version}`

  // Step 1: Initialize resumable upload
  let uploadUrl
  try {
    const initRes = await axios.post(
      `${API}/videos?uploadType=resumable&part=snippet,status`,
      {
        snippet: {
          title:       title || message?.slice(0, 100) || 'New Video',
          description: message || '',
        },
        status: {
          privacyStatus: 'public',
        },
      },
      {
        headers: {
          Authorization:           `Bearer ${accessToken}`,
          'Content-Type':          'application/json',
          'X-Upload-Content-Type': 'video/*',
        },
      },
    )
    uploadUrl = initRes.headers.location
  } catch (err) { handleYtError(err) }

  if (!uploadUrl) throw new Error('YouTube did not return an upload URL.')

  // Step 2: Stream video from URL to YouTube
  try {
    const videoRes = await axios.get(videoUrl, { responseType: 'stream' })
    const uploadRes = await axios.put(uploadUrl, videoRes.data, {
      headers: {
        'Content-Type': videoRes.headers['content-type'] || 'video/mp4',
        Authorization:  `Bearer ${accessToken}`,
      },
      maxContentLength: Infinity,
      maxBodyLength:    Infinity,
    })
    return { postId: uploadRes.data.id, videoId: uploadRes.data.id }
  } catch (err) { handleYtError(err) }
}

module.exports = { publishToYouTube, YtApiError }
