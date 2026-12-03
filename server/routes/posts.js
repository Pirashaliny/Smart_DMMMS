'use strict'
const express = require('express')
const { createPost, listPosts, updatePost, cancelPost, deletePost } = require('../lib/scheduledPosts')
const { processPostById } = require('../scheduler')
const { supabase } = require('../lib/supabase')
const router = express.Router()

// POST /api/posts — create post (draft / schedule / publish now)
// body: { userId, companyId, socialAccountId, platform, message, imageUrl, videoUrl,
//        scheduledAt?, publishNow?, status? ('draft'|'pending'), trackingCode? }
router.post('/', async (req, res) => {
  try {
    const { userId, companyId, socialAccountId, platform,
            message, imageUrl, videoUrl, scheduledAt, publishNow,
            status, trackingCode } = req.body
    if (!companyId || !socialAccountId || !platform)
      return res.status(400).json({ error: 'companyId, socialAccountId, platform required' })

    const finalStatus = status === 'draft'
      ? 'draft'
      : (publishNow || scheduledAt ? 'pending' : 'draft')
    if (finalStatus !== 'draft' && !scheduledAt && !publishNow)
      return res.status(400).json({ error: 'scheduledAt or publishNow required' })

    const id = await createPost({
      userId, companyId, socialAccountId, platform,
      message, imageUrl, videoUrl,
      scheduledAt: publishNow && !scheduledAt ? new Date(Date.now() + 5000).toISOString() : scheduledAt,
      status: finalStatus, trackingCode: trackingCode || null,
    })

    if (publishNow && finalStatus !== 'draft') {
      const post = await processPostById(id)
      if (post.status === 'failed') {
        return res.status(502).json({ success: false, id, error: post.error || 'Publish failed' })
      }
      return res.json({ success: true, id, postId: post.platform_post_id || null, status: post.status })
    }
    res.json({ success: true, id, status: finalStatus })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// GET /api/posts?companyId=
router.get('/', async (req, res) => {
  try {
    const { companyId } = req.query
    if (!companyId) return res.status(400).json({ error: 'companyId required' })
    const posts = await listPosts(companyId)
    res.json({ posts })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/posts/clicks?companyId= — per-post click counts
router.get('/clicks', async (req, res) => {
  try {
    const { companyId } = req.query
    if (!companyId) return res.status(400).json({ error: 'companyId required' })
    const { data, error } = await supabase
      .from('post_clicks')
      .select('post_id, tracking_code')
      .eq('company_id', companyId)
    if (error) throw new Error(error.message)
    const byPost = {}
    for (const row of data || []) {
      const key = row.post_id || `code:${row.tracking_code}`
      byPost[key] = (byPost[key] || 0) + 1
    }
    res.json({ byPost, total: data?.length || 0 })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/posts/:id
router.patch('/:id', async (req, res) => {
  try {
    const { cancel, ...fields } = req.body
    if (cancel) await cancelPost(req.params.id)
    else await updatePost(req.params.id, fields)
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// DELETE /api/posts/:id
router.delete('/:id', async (req, res) => {
  try {
    const { cancel } = req.query
    if (cancel === '1') await cancelPost(req.params.id)
    else await deletePost(req.params.id)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/posts/:id/publish-now
router.post('/:id/publish-now', async (req, res) => {
  try {
    await updatePost(req.params.id, {}) // no-op validation
    const { error } = await supabase.from('scheduled_posts')
      .update({ status: 'pending', scheduled_at: new Date(Date.now() - 1000).toISOString(), attempts: 0 })
      .eq('id', req.params.id)
    if (error) throw new Error(error.message)
    const post = await processPostById(req.params.id)
    if (post.status === 'failed') {
      return res.status(502).json({ success: false, error: post.error || 'Publish failed' })
    }
    res.json({ success: true, postId: post.platform_post_id || null, status: post.status })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
