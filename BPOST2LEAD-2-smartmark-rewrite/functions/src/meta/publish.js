/**
 * Facebook Page + Instagram publishing adapters.
 * Media must be reachable by Meta over public HTTPS (Firebase Storage download URLs are).
 */
const { graph, GraphError } = require('./graph')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function publishFacebook({ pageId, token, text, mediaUrls = [], mediaType }) {
  if (mediaType === 'video' && mediaUrls[0]) {
    const res = await graph('POST', `/${pageId}/videos`, { file_url: mediaUrls[0], description: text }, { accessToken: token, timeoutMs: 120000 })
    return { externalPostId: res.id, url: `https://www.facebook.com/${res.id}` }
  }
  if (mediaUrls.length === 1) {
    const res = await graph('POST', `/${pageId}/photos`, { url: mediaUrls[0], caption: text, published: true }, { accessToken: token })
    const id = res.post_id || res.id
    return { externalPostId: id, url: `https://www.facebook.com/${id}` }
  }
  if (mediaUrls.length > 1) {
    // Upload each photo unpublished, then attach all of them to one feed post.
    const ids = []
    for (const url of mediaUrls.slice(0, 10)) {
      const p = await graph('POST', `/${pageId}/photos`, { url, published: false }, { accessToken: token })
      ids.push(p.id)
    }
    const params = { message: text }
    ids.forEach((id, i) => { params[`attached_media[${i}]`] = { media_fbid: id } })
    const res = await graph('POST', `/${pageId}/feed`, params, { accessToken: token })
    return { externalPostId: res.id, url: `https://www.facebook.com/${res.id}` }
  }
  const res = await graph('POST', `/${pageId}/feed`, { message: text }, { accessToken: token })
  return { externalPostId: res.id, url: `https://www.facebook.com/${res.id}` }
}

async function waitForContainer(containerId, token, maxWaitMs = 150000) {
  const started = Date.now()
  while (Date.now() - started < maxWaitMs) {
    const res = await graph('GET', `/${containerId}`, { fields: 'status_code,status' }, { accessToken: token })
    if (res.status_code === 'FINISHED') return
    if (res.status_code === 'ERROR' || res.status_code === 'EXPIRED') {
      throw new GraphError('permanent', `Instagram could not process the media (${res.status || res.status_code}).`)
    }
    await sleep(5000)
  }
  throw new GraphError('transient', 'Instagram is still processing the video. Will try again.')
}

async function publishInstagram({ igUserId, token, text, mediaUrls = [], mediaType }) {
  if (!mediaUrls.length) throw new GraphError('permanent', 'Instagram posts need at least one image or video.')
  let creationId

  if (mediaType === 'video') {
    const c = await graph('POST', `/${igUserId}/media`, { media_type: 'REELS', video_url: mediaUrls[0], caption: text }, { accessToken: token })
    await waitForContainer(c.id, token)
    creationId = c.id
  } else if (mediaUrls.length === 1) {
    const c = await graph('POST', `/${igUserId}/media`, { image_url: mediaUrls[0], caption: text }, { accessToken: token })
    await waitForContainer(c.id, token, 60000)
    creationId = c.id
  } else {
    const children = []
    for (const url of mediaUrls.slice(0, 10)) {
      const c = await graph('POST', `/${igUserId}/media`, { image_url: url, is_carousel_item: true }, { accessToken: token })
      children.push(c.id)
    }
    const c = await graph('POST', `/${igUserId}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption: text }, { accessToken: token })
    await waitForContainer(c.id, token, 60000)
    creationId = c.id
  }

  const res = await graph('POST', `/${igUserId}/media_publish`, { creation_id: creationId }, { accessToken: token })
  let url = null
  try {
    const p = await graph('GET', `/${res.id}`, { fields: 'permalink' }, { accessToken: token })
    url = p.permalink || null
  } catch { /* permalink is optional */ }
  return { externalPostId: res.id, url }
}

module.exports = { publishFacebook, publishInstagram }
