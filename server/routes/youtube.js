'use strict'
require('dotenv').config()

const express  = require('express')
const crypto   = require('crypto')
const axios    = require('axios')
const rateLimit = require('express-rate-limit')

const { saveState, verifyState }      = require('../lib/stateStore')
const { saveSocialAccount,
        getSocialAccountsForCompany,
        disconnectAccount }           = require('../lib/socialAccounts')

const router  = express.Router()
const strictLimit = rateLimit({ windowMs: 60_000, max: 10,
  message: { error: 'Too many requests.' } })

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
].join(' ')

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/youtube/connect?companyId=&userId=
// ─────────────────────────────────────────────────────────────────────────────
router.get('/connect', strictLimit, async (req, res) => {
  const { companyId, userId } = req.query
  if (!companyId || !userId)
    return res.status(400).json({ error: 'companyId and userId required' })

  const state = crypto.randomBytes(24).toString('hex')
  await saveState(state, { companyId, userId })

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id',     process.env.YOUTUBE_CLIENT_ID)
  url.searchParams.set('redirect_uri',  process.env.YOUTUBE_REDIRECT_URI)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope',         SCOPES)
  url.searchParams.set('access_type',   'offline')  // get refresh token
  url.searchParams.set('prompt',        'consent')
  url.searchParams.set('state',         state)

  res.redirect(url.toString())
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/youtube/callback
// ─────────────────────────────────────────────────────────────────────────────
router.get('/callback', async (req, res) => {
  const { code, state, error } = req.query

  console.log('[youtube/callback] code present:', !!code)
  console.log('[youtube/callback] state present:', !!state)

  if (error) {
    console.log('[youtube/callback] error from Google:', error)
    return res.redirect(`http://localhost:5173/connect?error=${encodeURIComponent(error)}`)
  }

  const stateData = await verifyState(state)
  console.log('[youtube/callback] stateData found:', !!stateData)

  if (!stateData)
    return res.status(400).send('Invalid or expired state. Please try again.')

  const { companyId, userId } = stateData

  try {
    // Exchange code → tokens
    const tokenRes = await axios.post('https://oauth2.googleapis.com/token', null, {
      params: {
        code,
        client_id:     process.env.YOUTUBE_CLIENT_ID,
        client_secret: process.env.YOUTUBE_CLIENT_SECRET,
        redirect_uri:  process.env.YOUTUBE_REDIRECT_URI,
        grant_type:    'authorization_code',
      },
    })

    const { access_token, refresh_token } = tokenRes.data

    // Get channel info
    const channelRes = await axios.get(
      'https://www.googleapis.com/youtube/v3/channels',
      {
        params: { part: 'snippet', mine: true, access_token },
      }
    )

    const channel = channelRes.data.items?.[0]
    if (!channel)
      return res.redirect('http://localhost:5173/connect?error=No+YouTube+channel+found')

    const channelId   = channel.id
    const channelName = channel.snippet.title

    // Save encrypted tokens
    await saveSocialAccount({
      companyId,
      userId,
      platform:  'youtube',
      pageId:    channelId,
      pageName:  channelName,
      pageToken: JSON.stringify({ access_token, refresh_token }),
    })

    res.redirect('http://localhost:5173/connect?yt=connected')
  } catch (err) {
    console.error('[youtube callback]', err.message)
    res.redirect(`http://localhost:5173/connect?error=${encodeURIComponent('YouTube OAuth failed')}`)
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/youtube/accounts?companyId=
// ─────────────────────────────────────────────────────────────────────────────
router.get('/accounts', async (req, res) => {
  const { companyId } = req.query
  if (!companyId) return res.status(400).json({ error: 'companyId required' })
  try {
    const all      = await getSocialAccountsForCompany(companyId)
    const accounts = all.filter(a => a.platform === 'youtube')
    return res.json({ accounts })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
})

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/youtube/disconnect  { companyId, pageId }
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/disconnect', async (req, res) => {
  const { companyId, pageId } = req.body
  if (!companyId || !pageId)
    return res.status(400).json({ error: 'companyId and pageId required' })
  try {
    await disconnectAccount(companyId, 'youtube', pageId)
    return res.json({ success: true })
  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
})

module.exports = router
