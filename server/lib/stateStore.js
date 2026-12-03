'use strict'
const { supabase } = require('./supabase')

const TABLE  = 'oauth_states'
const TTL_MS = 10 * 60 * 1000

async function saveState(state, payload) {
  const expiresAt = new Date(Date.now() + TTL_MS).toISOString()
  const { error } = await supabase.from(TABLE).upsert({
    state,
    ...payload,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  })
  if (error) console.error('[stateStore] Save error:', error.message)
  console.log(`[stateStore] Saved state: ${state.slice(0, 8)}...`)
}

async function verifyState(state) {
  if (!state) { console.log('[stateStore] No state param'); return null }

  console.log(`[stateStore] Looking up state: ${state.slice(0, 8)}...`)

  const { data, error } = await supabase.from(TABLE)
    .select('*').eq('state', state).single()

  if (error || !data) { console.log('[stateStore] Not found'); return null }

  const now = Date.now()
  const exp = new Date(data.expires_at).getTime()
  const age = Math.round((now - new Date(data.created_at).getTime()) / 1000)

  console.log(`[stateStore] Found — age: ${age}s, expires in: ${Math.round((exp - now) / 1000)}s`)

  if (now > exp) {
    await supabase.from(TABLE).delete().eq('state', state)
    console.log('[stateStore] Expired')
    return null
  }

  // Single use — delete after verify
  await supabase.from(TABLE).delete().eq('state', state)
  console.log('[stateStore] Consumed ✅')

  const { state: _s, expires_at: _e, created_at: _c, ...payload } = data
  return payload
}

module.exports = { saveState, verifyState }
