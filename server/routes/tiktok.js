'use strict'
require('dotenv').config()
const express   = require('express')
const crypto    = require('crypto')
const axios     = require('axios')
const { supabase }                    = require('../lib/supabase')
const { saveState, verifyState }      = require('../lib/stateStore')
const { saveSocialAccount,
        getSocialAccountsForCompany,
        disconnectAccount }           = require('../lib/socialAccounts')
const { encrypt, decrypt }            = require('../lib/crypto')

const router = express.Router()

const CLIENT_KEY    = process.env.TIKTOK_CLIENT_KEY
const CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET
const REDIRECT_URI  = process.env.TIKTOK_REDIRECT_URI || 'http://localhost:3001/api/tiktok/callback'
const FRONTEND      = process.env.APP_URL || 'http://localhost:5173'

const SCOPES = 'user.info.basic,video.publish,video.upload'

// ── GET /api/tiktok/connect?companyId=&userId= ────────────────
router.get('/connect', async (req, res) => {
  const { companyId, userId } = req.query
  if (!companyId || !userId)
    return res.status(400).json({ error: 'companyId and userId required' })
  if (!CLIENT_KEY || !CLIENT_SECRET)
    return res.status(500).json({ error: 'TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET not set in server/.env' })

  const state = crypto.randomBytes(24).toString('hex')
  await saveState(state, { companyId, userId, platform: 'tiktok' })

  const url = new URL('https://www.tiktok.com/v2/auth/authorize/')
  url.searchParams.set('client_key',    CLIENT_KEY)
  url.searchParams.set('scope',         SCOPES)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('redirect_uri',  REDIRECT_URI)
  url.searchParams.set('state',         state)
  res.redirect(url.toString())
})

// ── GET /api/tiktok/callback ─────────────────────────────────
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query
  if (error)
    return res.redirect(`${FRONTEND}/connect?error=${encodeURIComponent(error)}`)
  const stateData = await verifyState(state)
  if (!stateData)
    return res.status(400).send('Invalid or expired state. Please try again.')
  const { companyId, userId } = stateData

  try {
    // 1. Exchange code → tokens
    const tokenRes = await axios.post('https://open.tiktokapis.com/v2/oauth/token/', null, {
      params: {
        client_key:    CLIENT_KEY,
        client_secret: CLIENT_SECRET,
        code,
        grant_type:    'authorization_code',
        redirect_uri:  REDIRECT_URI,
      },
    })
    const { access_token, refresh_token, expires_in, open_id } = tokenRes.data
    const expiresAt = Date.now() + (expires_in || 86400) * 1000

    // 2. Fetch profile
    let displayName = 'TikTok account'
    try {
      const infoRes = await axios.get('https://open.tiktokapis.com/v2/user/info/', {
        params: { fields: 'display_name,avatar_url' },
        headers: { Authorization: `Bearer ${access_token}` },
      })
      displayName = infoRes.data?.data?.user?.display_name || displayName
    } catch { /* non-fatal */ }

    // 3. Save account + encrypted token
    const tokenJson = JSON.stringify({ access_token, refresh_token, open_id, expires_at: expiresAt })
    await saveSocialAccount({
      companyId, userId, platform: 'tiktok',
      pageId: open_id, pageName: displayName, pageToken: tokenJson,
    })

    res.redirect(`${FRONTEND}/connect?tt=connected`)
  } catch (err) {
    console.error('[tiktok/callback]', err.response?.data || err.message)
    res.redirect(`${FRONTEND}/connect?error=${encodeURIComponent(err.response?.data?.error_description || err.message)}`)
  }
})

// ── GET /api/tiktok/accounts?companyId= ───────────────────────
router.get('/accounts', async (req, res) => {
  const { companyId } = req.query
  if (!companyId) return res.status(400).json({ error: 'companyId required' })
  const accounts = await getSocialAccountsForCompany(companyId)
  const tiktok = accounts.filter((a) => a.platform === 'tiktok')
  res.json({ accounts: tiktok.map((a) => ({
    platform: 'tiktok', status: a.status, pageId: a.page_id, pageName: a.page_name,
  })) })
})

// ── POST /api/tiktok/disconnect ──────────────────────────────
router.post('/disconnect', async (req, res) => {
  const { companyId, userId } = req.body
  try {
    await disconnectAccount(companyId, 'tiktok', userId || '')
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── Token refresh (used by the publisher) ─────────────────────
async function getValidTikTokToken(companyId) {
  const { data, error } = await supabase
    .from('social_tokens').select('id, access_token_encrypted')
    .like('id', `${companyId}_tiktok_%`)
    .limit(1)
  const row = data?.[0]
  if (error || !row) throw new Error('TikTok token not found — reconnect the account.')
  let tok
  try { tok = JSON.parse(decrypt(row.access_token_encrypted)) } catch { throw new Error('TikTok token corrupt — reconnect.') }

  if (tok.expires_at > Date.now() + 60_000) return tok.access_token

  const { data: refresh } = await axios.post('https://open.tiktokapis.com/v2/oauth/token/', null, {
    params: {
      client_key:    CLIENT_KEY,
      client_secret: CLIENT_SECRET,
      grant_type:    'refresh_token',
      refresh_token: tok.refresh_token,
    },
  })
  const fresh = {
    access_token: refresh.data.access_token,
    refresh_token: refresh.data.refresh_token || tok.refresh_token,
    open_id: tok.open_id,
    expires_at: Date.now() + (refresh.data.expires_in || 86400) * 1000,
  }
  await supabase.from('social_tokens')
    .update({ access_token_encrypted: encrypt(JSON.stringify(fresh)), updated_at: new Date().toISOString() })
    .eq('id', row.id)
  return fresh.access_token
}

module.exports = { router, getValidTikTokToken }
