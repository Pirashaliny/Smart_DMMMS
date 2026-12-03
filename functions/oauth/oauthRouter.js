/**
 * OAuth 2.0 flow router.
 * - oauthStart: returns the OAuth authorization URL for a given platform.
 * - oauthCallback: handles the redirect from the platform, exchanges the code,
 *   and stores the tokens server-side only.
 */
const admin = require('firebase-admin')

const db = admin.firestore()

// ─── Platform OAuth configurations (read from environment) ───────────────────
function platformConfig(platform) {
  const env = process.env
  const configs = {
    facebook: {
      authUrl:      'https://www.facebook.com/dialog/oauth',
      tokenUrl:     'https://graph.facebook.com/v19.0/oauth/access_token',
      clientId:     env.FACEBOOK_CLIENT_ID,
      clientSecret: env.FACEBOOK_CLIENT_SECRET,
      scope:        'pages_show_list,pages_manage_posts,pages_read_engagement',
    },
    instagram: {
      // Instagram uses the same Meta OAuth, different scope
      authUrl:      'https://www.facebook.com/dialog/oauth',
      tokenUrl:     'https://graph.facebook.com/v19.0/oauth/access_token',
      clientId:     env.FACEBOOK_CLIENT_ID,
      clientSecret: env.FACEBOOK_CLIENT_SECRET,
      scope:        'instagram_basic,instagram_content_publish,pages_show_list',
    },
    tiktok: {
      authUrl:      'https://www.tiktok.com/v2/auth/authorize/',
      tokenUrl:     'https://open.tiktokapis.com/v2/oauth/token/',
      clientId:     env.TIKTOK_CLIENT_ID,
      clientSecret: env.TIKTOK_CLIENT_SECRET,
      scope:        'user.info.basic,video.upload',
    },
    youtube: {
      authUrl:      'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl:     'https://oauth2.googleapis.com/token',
      clientId:     env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      scope:        'https://www.googleapis.com/auth/youtube.upload',
    },
    linkedin: {
      authUrl:      'https://www.linkedin.com/oauth/v2/authorization',
      tokenUrl:     'https://www.linkedin.com/oauth/v2/accessToken',
      clientId:     env.LINKEDIN_CLIENT_ID,
      clientSecret: env.LINKEDIN_CLIENT_SECRET,
      scope:        'r_liteprofile,w_member_social,r_organization_social,w_organization_social',
    },
    whatsapp: {
      // WhatsApp uses Meta OAuth
      authUrl:      'https://www.facebook.com/dialog/oauth',
      tokenUrl:     'https://graph.facebook.com/v19.0/oauth/access_token',
      clientId:     env.FACEBOOK_CLIENT_ID,
      clientSecret: env.FACEBOOK_CLIENT_SECRET,
      scope:        'whatsapp_business_management,whatsapp_business_messaging',
    },
  }
  return configs[platform]
}

const REDIRECT_BASE = process.env.FUNCTIONS_BASE_URL || 'https://your-project.cloudfunctions.net/oauthCallback'

/** Returns the authorization URL for the platform. */
function oauthStart(platform, companyId, uid) {
  const cfg = platformConfig(platform)
  if (!cfg) throw new Error(`Unknown platform: ${platform}`)

  // State encodes companyId + uid + platform for verification in callback
  const state = Buffer.from(JSON.stringify({ companyId, uid, platform })).toString('base64url')

  const url = new URL(cfg.authUrl)
  url.searchParams.set('client_id',     cfg.clientId)
  url.searchParams.set('redirect_uri',  REDIRECT_BASE)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope',         cfg.scope)
  url.searchParams.set('state',         state)

  return { url: url.toString() }
}

/** Express-style handler for the OAuth callback. */
async function oauthCallback(req, res) {
  const { code, state, error } = req.query

  if (error) {
    return res.redirect(`/connect?error=${encodeURIComponent(error)}`)
  }

  let stateData
  try {
    stateData = JSON.parse(Buffer.from(state, 'base64url').toString())
  } catch {
    return res.status(400).send('Invalid state parameter.')
  }

  const { companyId, uid, platform } = stateData
  const cfg = platformConfig(platform)
  if (!cfg) return res.status(400).send('Unknown platform.')

  try {
    const axios = require('axios')
    // Exchange code for tokens
    const tokenRes = await axios.post(cfg.tokenUrl, null, {
      params: {
        client_id:     cfg.clientId,
        client_secret: cfg.clientSecret,
        code,
        redirect_uri:  REDIRECT_BASE,
        grant_type:    'authorization_code',
      },
    })

    const { access_token, refresh_token, expires_in } = tokenRes.data

    // Store tokens server-side only — NEVER send to client
    await db.collection('socialTokens').doc(`${companyId}_${platform}`).set({
      companyId,
      platform,
      accessToken:    access_token,
      refreshToken:   refresh_token || null,
      expiresAt:      expires_in ? Date.now() + expires_in * 1000 : null,
      updatedAt:      admin.firestore.FieldValue.serverTimestamp(),
    })

    // Update the public socialAccounts document (no tokens)
    await db.collection('socialAccounts').doc(`${companyId}_${platform}`).set({
      companyId,
      platform,
      status:      'connected',
      connectedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true })

    res.redirect('/connect?success=true')
  } catch (err) {
    console.error('OAuth callback error:', err.message)
    res.redirect(`/connect?error=${encodeURIComponent(err.message)}`)
  }
}

module.exports = { oauthStart, oauthCallback }
