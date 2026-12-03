const axios = require('axios')

/**
 * Publish a video post to TikTok.
 * Uses the TikTok Content Posting API (Direct Post).
 * Requires a creator or business account with proper permissions.
 *
 * Note: Unreviewed apps can only post as SELF_ONLY (private).
 *
 * @param {object} post   – Firestore post document (must have a video mediaUrl)
 * @param {object} tokens – { accessToken, openId }
 */
async function publish(post, tokens) {
  const { accessToken, openId } = tokens

  if (!post.mediaUrls?.[0]) throw new Error('TikTok requires a video URL.')
  if (post.mediaType !== 'video') throw new Error('TikTok only supports video posts.')

  // Step 1: Initialize upload
  const initRes = await axios.post(
    'https://open.tiktokapis.com/v2/post/publish/video/init/',
    {
      post_info: {
        title:         post.caption?.slice(0, 150) || '',
        privacy_level: 'SELF_ONLY', // change to PUBLIC_TO_EVERYONE after app review
        disable_duet:  false,
        disable_stitch: false,
        disable_comment: false,
      },
      source_info: {
        source:    'PULL_FROM_URL',
        video_url: post.mediaUrls[0],
      },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
    },
  )

  const publishId = initRes.data?.data?.publish_id
  if (!publishId) throw new Error('TikTok did not return a publish_id.')

  return { publishId }
}

module.exports = { publish }
