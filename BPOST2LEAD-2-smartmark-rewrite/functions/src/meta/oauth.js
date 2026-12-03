/**
 * Facebook Login for Business → pick Pages / Instagram accounts → connect.
 *
 * 1. metaAuthUrl (callable)      returns the Meta login URL with a signed state
 * 2. metaOAuthCallback (HTTP)    verifies state, exchanges the code, loads Pages,
 *                                stores them in a short-lived server-only session
 * 3. listMetaAssets (callable)   shows the Pages/IG accounts (no tokens) to the user
 * 4. connectMetaAssets (callable) saves the chosen channels + encrypted page tokens
 */
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https')
const { db, FieldValue, Timestamp } = require('../lib/firebase')
const { requireAuth, requireMember } = require('../lib/guard')
const { encrypt, decrypt, signState, verifyState, randomId } = require('../lib/crypto')
const {
  META_APP_ID, META_APP_SECRET, TOKEN_ENC_KEY, OAUTH_STATE_SECRET,
  APP_URL, META_REDIRECT_URI, META_GRAPH_VERSION, META_LOGIN_CONFIG_ID,
} = require('../lib/config')
const { graph } = require('./graph')

const SCOPES = [
  'pages_show_list', 'pages_read_engagement', 'pages_manage_posts',
  'instagram_basic', 'instagram_content_publish', 'business_management',
]

exports.metaAuthUrl = onCall({ secrets: [META_APP_ID, OAUTH_STATE_SECRET] }, async (request) => {
  const uid = requireAuth(request)
  const { companyId } = request.data || {}
  await requireMember(uid, companyId, 'admin')

  const state = signState({ uid, companyId, nonce: randomId(8) })
  const url = new URL(`https://www.facebook.com/${META_GRAPH_VERSION.value()}/dialog/oauth`)
  url.searchParams.set('client_id', META_APP_ID.value())
  url.searchParams.set('redirect_uri', META_REDIRECT_URI.value())
  url.searchParams.set('state', state)
  url.searchParams.set('response_type', 'code')
  // Facebook Login for Business (Business-type apps): permissions come from the configuration.
  const configId = META_LOGIN_CONFIG_ID.value()
  if (configId) url.searchParams.set('config_id', configId)
  else url.searchParams.set('scope', SCOPES.join(','))
  return { url: url.toString() }
})

exports.metaOAuthCallback = onRequest(
  { secrets: [META_APP_ID, META_APP_SECRET, TOKEN_ENC_KEY, OAUTH_STATE_SECRET] },
  async (req, res) => {
    const back = (q) => res.redirect(`${APP_URL.value()}/channels?${new URLSearchParams(q)}`)
    if (req.query.error) return back({ metaError: req.query.error_description || req.query.error })

    let state
    try {
      state = verifyState(req.query.state)
    } catch (e) {
      return back({ metaError: e.message })
    }

    try {
      const short = await graph('GET', '/oauth/access_token', {
        client_id: META_APP_ID.value(),
        client_secret: META_APP_SECRET.value(),
        redirect_uri: META_REDIRECT_URI.value(),
        code: req.query.code,
      })
      const long = await graph('GET', '/oauth/access_token', {
        grant_type: 'fb_exchange_token',
        client_id: META_APP_ID.value(),
        client_secret: META_APP_SECRET.value(),
        fb_exchange_token: short.access_token,
      })
      // Page tokens obtained with a long-lived user token do not expire.
      const pages = []
      let next = '/me/accounts'
      let params = {
        fields: 'id,name,access_token,picture{url},instagram_business_account{id,username,profile_picture_url}',
        limit: 100,
      }
      while (next && pages.length < 500) {
        const page = await graph('GET', next, params, { accessToken: long.access_token })
        for (const p of page.data || []) {
          pages.push({
            id: p.id,
            name: p.name,
            picture: p.picture?.data?.url || null,
            tokenEnc: encrypt(p.access_token),
            instagram: p.instagram_business_account
              ? { id: p.instagram_business_account.id, username: p.instagram_business_account.username || '', picture: p.instagram_business_account.profile_picture_url || null }
              : null,
          })
        }
        next = page.paging?.next || null
        params = {}
      }

      const sessionId = randomId(16)
      await db.collection('oauthSessions').doc(sessionId).set({
        uid: state.uid,
        companyId: state.companyId,
        pages,
        expiresAt: Timestamp.fromMillis(Date.now() + 15 * 60 * 1000),
        createdAt: FieldValue.serverTimestamp(),
      })
      return back({ metaSession: sessionId })
    } catch (e) {
      console.error('metaOAuthCallback failed', e.message, e.details || '')
      return back({ metaError: 'Could not connect to Facebook. Please try again.' })
    }
  },
)

async function loadSession(uid, companyId, sessionId) {
  if (typeof sessionId !== 'string' || !/^[a-f0-9]{32}$/.test(sessionId)) {
    throw new HttpsError('invalid-argument', 'Invalid session.')
  }
  const ref = db.collection('oauthSessions').doc(sessionId)
  const snap = await ref.get()
  const s = snap.data()
  if (!snap.exists || s.uid !== uid || s.companyId !== companyId) throw new HttpsError('not-found', 'Session not found.')
  if (s.expiresAt.toMillis() < Date.now()) {
    await ref.delete()
    throw new HttpsError('deadline-exceeded', 'This connection session expired. Please connect again.')
  }
  return { ref, session: s }
}

exports.listMetaAssets = onCall(async (request) => {
  const uid = requireAuth(request)
  const { companyId, sessionId } = request.data || {}
  await requireMember(uid, companyId, 'admin')
  const { session } = await loadSession(uid, companyId, sessionId)
  return {
    pages: session.pages.map(({ id, name, picture, instagram }) => ({ id, name, picture, instagram })),
  }
})

exports.connectMetaAssets = onCall({ secrets: [TOKEN_ENC_KEY] }, async (request) => {
  const uid = requireAuth(request)
  const { companyId, sessionId, pageIds = [], instagramIds = [] } = request.data || {}
  const { companyRef } = await requireMember(uid, companyId, 'admin')
  const { ref, session } = await loadSession(uid, companyId, sessionId)
  if (!Array.isArray(pageIds) || !Array.isArray(instagramIds)) throw new HttpsError('invalid-argument', 'Bad selection.')

  const batch = db.batch()
  const connected = []
  for (const page of session.pages) {
    // Validate the token still decrypts before saving.
    decrypt(page.tokenEnc)
    if (pageIds.includes(page.id)) {
      const chId = `fb_${page.id}`
      batch.set(companyRef.collection('channels').doc(chId), {
        platform: 'facebook', externalId: page.id, name: page.name, pictureUrl: page.picture,
        status: 'connected', lastError: null, connectedAt: FieldValue.serverTimestamp(), connectedBy: uid,
      })
      batch.set(db.collection('channelSecrets').doc(`${companyId}_${chId}`), {
        companyId, channelId: chId, tokenEnc: page.tokenEnc, tokenType: 'page', updatedAt: FieldValue.serverTimestamp(),
      })
      connected.push(chId)
    }
    if (page.instagram && instagramIds.includes(page.instagram.id)) {
      const chId = `ig_${page.instagram.id}`
      batch.set(companyRef.collection('channels').doc(chId), {
        platform: 'instagram', externalId: page.instagram.id, name: `@${page.instagram.username}`,
        pictureUrl: page.instagram.picture, linkedPageId: page.id,
        status: 'connected', lastError: null, connectedAt: FieldValue.serverTimestamp(), connectedBy: uid,
      })
      batch.set(db.collection('channelSecrets').doc(`${companyId}_${chId}`), {
        companyId, channelId: chId, tokenEnc: page.tokenEnc, tokenType: 'page', updatedAt: FieldValue.serverTimestamp(),
      })
      connected.push(chId)
    }
  }
  if (!connected.length) throw new HttpsError('invalid-argument', 'Select at least one Page or Instagram account.')
  batch.delete(ref)
  await batch.commit()
  return { connected }
})
