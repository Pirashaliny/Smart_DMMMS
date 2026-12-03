'use strict'
const { createClient } = require('@supabase/supabase-js')

const supabaseUrl        = process.env.SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn('[supabase] SUPABASE_URL or SUPABASE_SERVICE_KEY not set')
}

// Service role client — bypasses RLS, server-side only
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
})

module.exports = { supabase }
