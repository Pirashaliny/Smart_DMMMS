'use strict'
const { supabase } = require('./supabase')
const TABLE = 'scheduled_posts'

async function createPost({ userId, companyId, socialAccountId, platform,
  message, imageUrl, videoUrl, scheduledAt, status = 'pending', trackingCode = null }) {
  if (!message && !imageUrl && !videoUrl)
    throw new Error('message or media is required')

  const isDraft = status === 'draft'
  if (!isDraft && scheduledAt && new Date(scheduledAt) <= new Date())
    throw new Error('scheduled_at must be in the future')

  const { data, error } = await supabase.from(TABLE).insert({
    user_id:           userId,
    company_id:        companyId,
    social_account_id: socialAccountId,
    platform,
    message:       message  || null,
    image_url:     imageUrl || null,
    video_url:     videoUrl || null,
    tracking_code: trackingCode,
    scheduled_at:  isDraft ? null : (scheduledAt || new Date().toISOString()),
    status:        isDraft ? 'draft' : status,
    attempts:      0,
  }).select().single()
  if (error) throw new Error(error.message)
  return data.id
}

async function getPost(postId) {
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', postId).single()
  if (error || !data) throw new Error('Post not found')
  return data
}

async function listPosts(companyId) {
  const { data, error } = await supabase.from(TABLE)
    .select('*').eq('company_id', companyId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data || []
}

async function updatePost(postId, fields) {
  const updates = {}
  if (fields.message     !== undefined) updates.message    = fields.message
  if (fields.imageUrl    !== undefined) updates.image_url  = fields.imageUrl
  if (fields.videoUrl    !== undefined) updates.video_url  = fields.videoUrl
  if (fields.trackingCode!== undefined) updates.tracking_code = fields.trackingCode
  if (fields.status      !== undefined) updates.status      = fields.status
  if (fields.scheduledAt !== undefined) {
    if (new Date(fields.scheduledAt) <= new Date())
      throw new Error('scheduled_at must be in the future')
    updates.scheduled_at = fields.scheduledAt
    if (fields.status === undefined) updates.status = 'pending'
  }
  const { error } = await supabase.from(TABLE).update(updates).eq('id', postId)
  if (error) throw new Error(error.message)
}

async function cancelPost(postId) {
  const { error } = await supabase.from(TABLE).update({ status: 'cancelled' }).eq('id', postId)
  if (error) throw new Error(error.message)
}

async function deletePost(postId) {
  const { error } = await supabase.from(TABLE).delete().eq('id', postId)
  if (error) throw new Error(error.message)
}

async function resetStaleProcessing() {
  const { data, error } = await supabase.from(TABLE)
    .update({ status: 'pending' }).eq('status', 'processing').select()
  if (!error && data?.length > 0)
    console.log(`[scheduler] Reset ${data.length} stale processing post(s)`)
}

module.exports = { createPost, getPost, listPosts, updatePost, cancelPost, deletePost, resetStaleProcessing }
