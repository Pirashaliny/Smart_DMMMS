'use strict'
require('dotenv').config()

const express   = require('express')
const rateLimit = require('express-rate-limit')
const crypto    = require('crypto')
const axios     = require('axios')

const { publishToFacebook }         = require('../publishers/facebook')
const { appsecretProof }            = require('../lib/appsecretProof')
const { saveState, verifyState }    = require('../lib/stateStore')
const { saveSocialAccount,
        getSocialAccountsForCompany,
        disconnectAccount }         = require('../lib/socialAccounts')

const router  = express.Router()
const VERSION = process.env.FB_GRAPH_VERSION || 'v24.0'
const GRAPH   = `https://graph.facebook.com/${VERSION}`

// ── Rate limiters ─────────────────────────────────────────────────────────────
const strictLimit = rateLimit({ windowMs: 60_000, max: 10,
  message: { error: 'Too many requests.' } })

// ── Helpers ───────────────────────────────────────────────────────────────────
function graphGet(path, token, extraParams = {}) {
  return axios.get(`${GRAPH}${path}`, {
    params: {
      access_token:    token,
      appsecret_proof: appsecretProof(token),
      ...extraParams,
    },
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// PART 1 — Quick test
// POST /api/facebook/test-post  { message? }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/test-post', strictLimit, async (req, res) => {
  const pageId    = process.env.FB_PAGE_ID
  const pageToken = process.env.FB_PAGE_TOKEN
  if (!pageId || !pageToken)
    return res.status(500).json({ error: 'FB_PAGE_ID / FB_PAGE_TOKEN not set' })

  const message = req.body?.message || `DMMMS test — ${new Date().toISOString()}`
  try {
    const result = await publishToFacebook({ pageId, pageToken, message })
    return res.json({ success: true, postId: result.postId })
  } catch (err) {
    return res.status(502).json({
      success: false,
      error:   err.fbMsg  || err.message,
      code:    err.code    ?? null,
      subcode: err.subcode ?? null,
    })
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// PART 2 — OAuth Connect
// GET /api/facebook/connect?companyId=&userId=
// ─────────────────────────────────────────────────────────────────────────────
router.get('/connect', strictLimit, async (req, res) => {
  const { companyId, userId } = req.query
  if (!companyId || !userId)
    return res.status(400).json({ error: 'companyId and userId are required' })

  const state = crypto.randomBytes(24).toString('hex')
  await saveState(state, { companyId, userId })

  const url = new URL(`https://www.facebook.com/${VERSION}/dialog/oauth`)
  url.searchParams.set('client_id',     process.env.FB_APP_ID)
  url.searchParams.set('redirect_uri',  process.env.FB_REDIRECT_URI)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope',
    'pages_show_list,pages_manage_posts,pages_read_engagement,business_management')
  url.searchParams.set('state', state)

  res.redirect(url.toString())
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/facebook/callback  (Meta redirects here after user grants access)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query

  if (error) {
    return res.redirect(
      `http://localhost:5173/connect?error=${encodeURIComponent(error)}`)
  }

  // 1. Verify state (CSRF)
  const stateData = await verifyState(state)
  if (!stateData)
    return res.status(400).send('Invalid or expired state. Please try connecting again.')

  const { companyId, userId } = stateData

  try {
    // 2. Exchange code → short-lived user token
    const shortRes = await axios.get(`${GRAPH}/oauth/access_token`, {
      params: {
        client_id:     process.env.FB_APP_ID,
        client_secret: process.env.FB_APP_SECRET,
        redirect_uri:  process.env.FB_REDIRECT_URI,
        code,
      },
    })
    const shortToken = shortRes.data.access_token

    // 3. Exchange → long-lived user token
    const longRes = await axios.get(`${GRAPH}/oauth/access_token`, {
      params: {
        grant_type:        'fb_exchange_token',
        client_id:         process.env.FB_APP_ID,
        client_secret:     process.env.FB_APP_SECRET,
        fb_exchange_token: shortToken,
      },
    })
    const longToken = longRes.data.access_token

    // 4. Fetch pages with their never-expiring page tokens
    let pages = []
    try {
      const accRes = await graphGet('/me/accounts', longToken, {
        fields: 'id,name,access_token',
      })
      pages = accRes.data?.data || []
    } catch (_) {}

    // 5. Fallback: try /me/businesses → owned_pages
    if (pages.length === 0) {
      try {
        const bizRes  = await graphGet('/me/businesses', longToken, { fields: 'id,name' })
        const bizList = bizRes.data?.data || []
        for (const biz of bizList) {
          const pRes = await graphGet(
            `/${biz.id}/owned_pages`, longToken,
            { fields: 'id,name,access_token' })
          pages.push(...(pRes.data?.data || []))
        }
      } catch (_) {}
    }

    if (pages.length === 0) {
      return res.redirect(
        'http://localhost:5173/connect?error=No+Facebook+Pages+found')
    }

    // 6. Save state temporarily so the page-picker POST can use it
    const pickState = crypto.randomBytes(16).toString('hex')
    saveState(pickState, { companyId, userId, pages })

    // 7. Show page picker HTML (names + ids only — NO tokens in HTML)
    const options = pages
      .map(p => `<option value="${p.id}">${p.name} (${p.id})</option>`)
      .join('')

    return res.send(`<!DOCTYPE html>
<html>
<head>
  <title>Choose Facebook Page — DMMMS</title>
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#0f172a;color:#fff}
    .box{background:#1e293b;border:1px solid #334155;border-radius:16px;padding:32px;width:100%;max-width:400px}
    h2{margin:0 0 8px;font-size:20px}
    p{color:#94a3b8;font-size:14px;margin:0 0 20px}
    select{width:100%;padding:10px 12px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;font-size:14px;margin-bottom:16px}
    button{width:100%;padding:12px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:15px;font-weight:600;cursor:pointer}
    button:hover{background:#1d4ed8}
  </style>
</head>
<body>
<div class="box">
  <h2>Connect Facebook Page</h2>
  <p>Select the Page you want to publish to from DMMMS.</p>
  <form method="POST" action="/api/facebook/select-page">
    <input type="hidden" name="pickState" value="${pickState}">
    <select name="pageId">${options}</select>
    <button type="submit">Connect this Page</button>
  </form>
</div>
</body>
</html>`)
  } catch (err) {
    console.error('[fb callback]', err.message)
    return res.redirect(
      `http://localhost:5173/connect?error=${encodeURIComponent('OAuth failed')}`)
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/facebook/select-page  (page picker form submit)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/select-page', express.urlencoded({ extended: true }), async (req, res) => {
  const { pickState, pageId } = req.body
  const stateData = await verifyState(pickState)
  if (!stateData)
    return res.status(400).send('Session expired. Please connect again.')

  const { companyId, userId, pages } = stateData
  const page = pages.find(p => p.id === pageId)
  if (!page)
    return res.status(400).send('Invalid page selection.')

  try {
    await saveSocialAccount({
      companyId,
      userId,
      platform:  'facebook',
      pageId:    page.id,
      pageName:  page.name,
      pageToken: page.access_token,   // encrypted inside saveSocialAccount
    })
    return res.redirect('http://localhost:5173/connect?fb=connected')
  } catch (err) {
    console.error('[select-page]', err.message)
    return res.redirect(
      `http://localhost:5173/connect?error=${encodeURIComponent('Failed to save account')}`)
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/facebook/accounts?companyId=
// Returns connected pages (no tokens)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/accounts', async (req, res) => {
  const { companyId } = req.query
  if (!companyId)
    return res.status(400).json({ error: 'companyId required' })
  try {
    const accounts = await getSocialAccountsForCompany(companyId)
    return res.json({ accounts })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/facebook/disconnect
// Body: { companyId, pageId }
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/disconnect', async (req, res) => {
  const { companyId, pageId } = req.body
  if (!companyId || !pageId)
    return res.status(400).json({ error: 'companyId and pageId required' })
  try {
    await disconnectAccount(companyId, 'facebook', pageId)
    return res.json({ success: true })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
})

module.exports = router
