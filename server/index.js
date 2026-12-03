'use strict'
require('dotenv').config()

const express = require('express')
const cors    = require('cors')

const app  = express()
const PORT = process.env.PORT || 3001

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: 'http://localhost:5173', credentials: true }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', async (_req, res) => {
  const { supabase } = require('./lib/supabase')
  const { error } = await supabase.from('companies').select('id').limit(1)
  res.json({ status: 'ok', supabaseReady: !error, ts: new Date().toISOString() })
})

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/facebook',  require('./routes/facebook'))
app.use('/api/youtube',   require('./routes/youtube'))
app.use('/api/posts',     require('./routes/posts'))
app.use('/api/companies', require('./routes/companies'))
app.use('/api/ai',        require('./routes/ai'))
app.use('/api/track',     require('./routes/track'))
app.use('/api/tiktok',    require('./routes/tiktok').router)
app.use('/t',             require('./routes/track'))  // short link redirect

// ── Global error handler ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('[server error]', err.message)  // never log tokens
  res.status(500).json({ error: 'Internal server error' })
})

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  console.log(`DMMMS server running → http://localhost:${PORT}`)
  console.log(`FB_REDIRECT_URI = ${process.env.FB_REDIRECT_URI}`)

  // Test Supabase connection
  const { supabase } = require('./lib/supabase')
  const { error } = await supabase.from('companies').select('id').limit(1)
  if (error) {
    console.warn('[supabase] Connection issue:', error.message)
  } else {
    console.log('[supabase] Connected ✅')
  }

  // Start scheduler
  try {
    const { startScheduler } = require('./scheduler')
    startScheduler()
  } catch (err) {
    console.warn('[scheduler] Could not start:', err.message)
  }
})

module.exports = app
