const axios = require('axios')

const LINKEDIN_API = 'https://api.linkedin.com/v2'

/**
 * Publish to a LinkedIn profile or company page.
 * Uses the LinkedIn Share API (UGC Posts).
 *
 * @param {object} post   – Firestore post document
 * @param {object} tokens – { accessToken, personUrn }
 *   personUrn example: "urn:li:person:ABC123" or "urn:li:organization:123"
 */
async function publish(post, tokens) {
  const { accessToken, personUrn } = tokens

  const headers = {
    Authorization:  `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'X-Restli-Protocol-Version': '2.0.0',
  }

  let shareContent
  if (post.mediaUrls?.[0] && post.mediaType === 'image') {
    // Image post: register, upload, then share
    const asset = await registerImage(personUrn, accessToken, headers)
    await uploadLinkedInImage(asset.uploadUrl, post.mediaUrls[0])

    shareContent = {
      shareCommentary:  { text: post.caption || '' },
      shareMediaCategory: 'IMAGE',
      media: [{
        status: 'READY',
        description: { text: '' },
        media:  asset.assetUrn,
        title:  { text: '' },
      }],
    }
  } else {
    shareContent = {
      shareCommentary:    { text: post.caption || '' },
      shareMediaCategory: 'NONE',
    }
  }

  const body = {
    author:    personUrn,
    lifecycleState: 'PUBLISHED',
    specificContent: {
      'com.linkedin.ugc.ShareContent': shareContent,
    },
    visibility: {
      'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
    },
  }

  const res = await axios.post(`${LINKEDIN_API}/ugcPosts`, body, { headers })
  return { postId: res.headers['x-restli-id'] || res.data.id }
}

async function registerImage(owner, accessToken, headers) {
  const res = await axios.post(
    `${LINKEDIN_API}/assets?action=registerUpload`,
    {
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner,
        serviceRelationships: [{ relationshipType: 'OWNER', identifier: 'urn:li:userGeneratedContent' }],
      },
    },
    { headers },
  )
  const value = res.data.value
  return {
    uploadUrl: value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'].uploadUrl,
    assetUrn:  value.asset,
  }
}

async function uploadLinkedInImage(uploadUrl, imageUrl) {
  const imgRes = await axios.get(imageUrl, { responseType: 'arraybuffer' })
  await axios.put(uploadUrl, imgRes.data, {
    headers: { 'Content-Type': 'application/octet-stream' },
  })
}

module.exports = { publish }
