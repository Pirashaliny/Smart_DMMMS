'use strict'
const cron             = require('node-cron')
const { supabase }     = require('./lib/supabase')
const { publishToFacebook } = require('./publishers/facebook')
const { publishToYouTube }  = require('./publishers/youtube')
const { publishToTikTok }   = require('./publishers/tiktok')
const { getValidTikTokToken } = require('./routes/tiktok')
const { decryptToken, setStatus } = require('./lib/socialAccounts')
const { resetStaleProcessing }    = require('./lib/scheduledPosts')

const MAX_ATTEMPTS = 3

const PUBLISHERS = {
  facebook: async (post, token) => publishToFacebook({
    pageId:    post.social_account_id,
    pageToken: token,
    message:   post.message,
    imageUrl:  post.image_url,
    videoUrl:  post.video_url,
  }),
  youtube: async (post, token) => {
    const { access_token } = JSON.parse(token)
    return publishToYouTube({
      accessToken: access_token,
      message:     post.message,
      videoUrl:    post.video_url,
      title:       post.message?.slice(0, 100),
    })
  },
  tiktok: async (post) => {
    // Token (with auto-refresh) is fetched by the route helper
    const accessToken = await getValidTikTokToken(post.company_id)
    return publishToTikTok({
      accessToken,
      message:  post.message,
      videoUrl: post.video_url,
    })
  },
}

async function runScheduler() {
  const now = new Date().toISOString()

  const { data: posts, error } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('status', 'pending')
    .lte('scheduled_at', now)

  if (error) { console.error('[scheduler] Query error:', error.message); return }
  if (!posts?.length) return

  console.log(`[scheduler] ${posts.length} post(s) due`)
  await Promise.allSettled(posts.map(post => processPost(post)))
}

async function processPost(post) {
  // Atomically claim the post
  const { data, error } = await supabase
    .from('scheduled_posts')
    .update({ status: 'processing' })
    .eq('id', post.id)
    .eq('status', 'pending')
    .select()

  if (error || !data?.length) return // already claimed

  const publisher = PUBLISHERS[post.platform]
  if (!publisher) {
    await supabase.from('scheduled_posts').update({
      status: 'failed', error: `No publisher for ${post.platform}`
    }).eq('id', post.id)
    return
  }

  try {
    const token  = await decryptToken(post.company_id, post.platform, post.social_account_id)
    const result = await publisher(post, token)

    await supabase.from('scheduled_posts').update({
      status:           'posted',
      platform_post_id: result.postId,
      error:            null,
    }).eq('id', post.id)

    console.log(`[scheduler] ✅ Posted ${post.id} → ${result.postId}`)

  } catch (err) {
    const attempts = (post.attempts || 0) + 1
    console.error(`[scheduler] ❌ Post ${post.id} attempt ${attempts}:`, err.message)

    const isTokenError = err.code === 190
    if (isTokenError) {
      await setStatus(post.company_id, post.platform, post.social_account_id, 'expired')
    }

    if (attempts >= MAX_ATTEMPTS || isTokenError) {
      await supabase.from('scheduled_posts').update({
        status: 'failed', error: err.message, attempts
      }).eq('id', post.id)
    } else {
      await supabase.from('scheduled_posts').update({
        status: 'pending', error: err.message, attempts,
        scheduled_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      }).eq('id', post.id)
    }
  }
}

function startScheduler() {
  resetStaleProcessing().catch(console.error)
  cron.schedule('* * * * *', () => {
    runScheduler().catch(err => console.error('[scheduler] Error:', err.message))
  })
  console.log('[scheduler] Started — runs every minute')
}

/** Fetch a single post by id and run it through processPost. Returns the post row. */
async function processPostById(postId) {
  const { data: post, error } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('id', postId)
    .single()
  if (error || !post) throw new Error('Post not found')
  await processPost(post)
  const { data: fresh } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('id', postId)
    .single()
  return fresh || post
}

module.exports = { startScheduler, processPostById, runScheduler }
