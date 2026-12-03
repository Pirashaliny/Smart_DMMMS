'use strict'
/**
 * TikTok Content Posting API publisher.
 * publishToTikTok({ accessToken, message, videoUrl })
 * Uses the "PULL_FROM_URL" direct-post flow: TikTok downloads the video
 * from the (Cloudinary) URL itself. Video required.
 *
 * NOTE: unaudited TikTok apps can only post with privacy_level
 * 'SELF_ONLY' (draft). Audited (verified) apps can post publicly —
 * set TIKTOK_PRIVACY_LEVEL=PUBLIC_TO_EVERYONE in server/.env once
 * your app passes TikTok's audit.
 */
const axios = require('axios')

async function publishToTikTok({ accessToken, message, videoUrl }) {
  if (!videoUrl) throw new Error('TikTok requires a video URL.')

  const privacy = process.env.TIKTOK_PRIVACY_LEVEL || 'SELF_ONLY'

  const res = await axios.post(
    'https://open.tiktokapis.com/v2/post/publish/video/init/',
    {
      post_info: {
        title: (message || '').slice(0, 2200),
        privacy_level: privacy,
        disable_comment: false,
        disable_duet: false,
        disable_stitch: false,
      },
      source_info: {
        source: 'PULL_FROM_URL',
        video_url: videoUrl,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
    }
  )

  const d = res.data
  if (d?.data?.publish_id) {
    return { postId: d.data.publish_id }
  }
  throw new Error(d?.error?.message || 'TikTok publish failed')
}

module.exports = { publishToTikTok }
