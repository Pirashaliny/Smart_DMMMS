'use strict'
const express  = require('express')
const { supabase } = require('../lib/supabase')
const router   = express.Router()

/**
 * GET /t/:code
 * Tracks a WhatsApp link click and redirects to WhatsApp.
 * URL: /t/P-XXXX?cid=<companyId>&wa=<whatsappNumber>
 * post_id is resolved from the tracking code (posts table), no pid needed.
 */
router.get('/:code', async (req, res) => {
  const { code }   = req.params
  const { cid, wa } = req.query
  let postId = null
  let companyId = cid || null

  if (code) {
    // Resolve the post (and company) from the tracking code
    const { data: post } = await supabase
      .from('scheduled_posts')
      .select('id, company_id')
      .eq('tracking_code', code)
      .limit(1)
    if (post && post.length) {
      postId    = post[0].id
      companyId = companyId || post[0].company_id
    }
  }

  // Track the click (fire and forget)
  if (companyId || postId) {
    supabase.from('post_clicks').insert({
      company_id:    companyId,
      post_id:       postId,
      tracking_code: code,
      user_agent:    req.headers['user-agent'] || null,
      ip:            req.ip || null,
      referrer:      req.headers.referer || null,
    }).then(() => {}).catch(() => {})
  }

  // Redirect to WhatsApp with the tracking code in the message
  const number  = (wa || '').replace(/[^\d]/g, '')
  const message = encodeURIComponent(`Hi! I'm interested in this offer ${code} 🛒`)
  const waUrl   = number
    ? `https://wa.me/${number}?text=${message}`
    : `https://wa.me/?text=${message}`
  res.redirect(302, waUrl)
})

/**
 * GET /api/track/stats?companyId=&code=
 * Click count for a company (optionally one tracking code).
 */
router.get('/stats', async (req, res) => {
  const { companyId, code } = req.query
  if (!companyId && !code) return res.status(400).json({ error: 'companyId or code required' })
  try {
    let q = supabase.from('post_clicks').select('*', { count: 'exact', head: true })
    if (companyId) q = q.eq('company_id', companyId)
    if (code)      q = q.eq('tracking_code', code)
    const { count, error } = await q
    if (error) throw new Error(error.message)
    res.json({ clicks: count })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
