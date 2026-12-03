// Firestore-compatible data layer — now backed by Supabase (Postgres + Express server).
// Exports keep the same names and return shapes ({ docs: [{ id, data() }] } etc.)
// so every existing page keeps working without edits.
import { supabase } from '../lib/supabaseClient'
import { SERVER } from '../lib/serverUrl'

// ── shape helpers ──────────────────────────────────────────────
const snapDoc = (id, row) => ({ id, exists: () => !!row, data: () => row || {} })
const snapList = (rows) => ({
  docs: (rows || []).filter(Boolean).map((r) => snapDoc(r.id ?? r.post_id ?? r.user_id, r)),
  empty: !rows?.length,
})
const ts = (iso) => (iso ? { seconds: new Date(iso).getTime() / 1000 } : null)

async function api(path, opts = {}) {
  const res = await fetch(`${SERVER}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}

// ── users ─────────────────────────────────────────────────────
export async function getUserDoc(uid) {
  const { data } = await supabase
    .from('users')
    .select('id, name, email, active_company_id, created_at')
    .eq('id', uid)
    .maybeSingle()
  const row = data
    ? {
        id: data.id,
        name: data.name,
        email: data.email,
        companyId: data.active_company_id,
        createdAt: ts(data.created_at),
      }
    : null
  return snapDoc(uid, row)
}

export async function updateUserDoc(uid, upd) {
  const fields = {}
  if (upd.name !== undefined) fields.name = upd.name
  if (upd.email !== undefined) fields.email = upd.email
  if (upd.companyId !== undefined) fields.active_company_id = upd.companyId
  if (Object.keys(fields).length) {
    const { error } = await supabase.from('users').update(fields).eq('id', uid)
    if (error) throw new Error(error.message)
  }
}

// ── companies ─────────────────────────────────────────────────
const companyRow = (c) => ({
  id: c.id,
  name: c.name,
  industry: c.industry,
  city: c.city,
  whatsappNumber: c.whatsapp_number,
  languages: c.languages,
  brandVoice: c.brand_voice,
  products: c.products,
  audience: c.audience,
  description: c.description,
  logoURL: c.logo_url,
  email: c.email,
  phone: c.phone,
  website: c.website,
  address: c.address,
  country: c.country,
  ownerId: c.owner_id,
  createdAt: ts(c.created_at),
  _raw: c,
})

export async function getCompany(companyId) {
  const { data } = await supabase.from('companies').select('*').eq('id', companyId).maybeSingle()
  return snapDoc(companyId, data ? companyRow(data) : null)
}

export async function getCompaniesByIds(ids) {
  if (!ids?.length) return snapList([])
  const { data } = await supabase.from('companies').select('*').in('id', ids)
  return snapList((data || []).map(companyRow))
}

export async function getUserCompanies(uid) {
  const { data } = await supabase
    .from('user_companies')
    .select('companies(*), role')
    .eq('user_id', uid)
  const rows = (data || [])
    .filter((r) => r.companies)
    .map((r) => ({ ...companyRow(r.companies), role: r.role }))
  return snapList(rows)
}

export async function switchActiveCompany(uid, companyId) {
  await api('/api/companies/active', { method: 'PATCH', body: { userId: uid, companyId } })
}

export async function createCompany(ownerId, data) {
  // data: name, industry, city, whatsappNumber, languages, brandVoice, description, products, audience, logoURL
  const body = {
    userId: ownerId,
    name: data.name,
    industry: data.industry,
    whatsappNumber: data.whatsappNumber,
    city: data.city,
    languages: data.languages,
    brandVoice: data.brandVoice,
    description: data.description,
    products: data.products,
    audience: data.audience,
    logoUrl: data.logoURL,
    website: data.website,
    address: data.address,
    country: data.country,
  }
  const out = await api('/api/companies/create', { method: 'POST', body })
  return { id: out.companyId }
}

export async function updateCompany(companyId, upd) {
  const body = {}
  const map = {
    name: 'name', industry: 'industry', city: 'city', logoURL: 'logoUrl',
    email: 'email', phone: 'phone', website: 'website', address: 'address',
    country: 'country', description: 'description', products: 'products',
    audience: 'audience', brandVoice: 'brandVoice', languages: 'languages',
  }
  for (const [k, to] of Object.entries(map)) if (upd[k] !== undefined) body[to] = upd[k]
  if (upd.whatsappNumber !== undefined) body.whatsappNumber = upd.whatsappNumber
  await api(`/api/companies/${companyId}`, { method: 'PATCH', body })
}

export async function deleteCompany(companyId, ownerId) {
  await api(`/api/companies/${companyId}`, {
    method: 'DELETE',
    body: { userId: ownerId },
  })
}

// ── social accounts ────────────────────────────────────────────
const accountRow = (a) => ({
  id: a.id,
  platform: a.platform,
  pageId: a.page_id,
  pageName: a.page_name,
  status: a.status,
  connectedAt: ts(a.connected_at),
  _raw: a,
})

export async function getSocialAccounts(companyId) {
  const { data } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('company_id', companyId)
    .order('connected_at', { ascending: false })
  return snapList((data || []).map(accountRow))
}

export async function upsertSocialAccount(companyId, platform, data) {
  const accountId = data.id || `${companyId}_${platform}_${data.pageId || 'main'}`
  const { error } = await supabase.from('social_accounts').upsert({
    id: accountId,
    company_id: companyId,
    platform,
    page_id: data.pageId || null,
    page_name: data.pageName || null,
    status: data.status || 'connected',
    updated_at: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
  return { id: accountId }
}

export async function disconnectSocialAccount(companyId, platform, _pageId) {
  const { error } = await supabase
    .from('social_accounts')
    .update({ status: 'disconnected', updated_at: new Date().toISOString() })
    .eq('company_id', companyId)
    .eq('platform', platform)
  if (error) throw new Error(error.message)
}

// ── posts ──────────────────────────────────────────────────────
const postRow = (p) => ({
  id: p.id,
  caption: p.message || '',
  message: p.message,
  status: p.status === 'posted' ? 'published' : p.status,
  platforms: p.platform ? [p.platform] : [],
  platform: p.platform,
  scheduledAt: ts(p.scheduled_at),
  publishedAt: p.status === 'posted' ? ts(p.updated_at || p.scheduled_at) : null,
  createdAt: ts(p.created_at),
  mediaUrls: [p.image_url, p.video_url].filter(Boolean),
  imageUrl: p.image_url,
  videoUrl: p.video_url,
  trackingCode: p.tracking_code,
  error: p.error,
  platformPostId: p.platform_post_id,
  results: p.platform_post_id ? { [p.platform]: { success: true, postId: p.platform_post_id } } : {},
})

export async function getPosts(companyId) {
  const { data, error } = await supabase
    .from('scheduled_posts')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return snapList((data || []).map(postRow))
}

/**
 * createPost — creates one row per platform via the Express server.
 * data: { companyId, createdBy, caption, mediaUrls, mediaType, platforms,
 *         status ('draft'|'scheduled'|'publishing'), scheduledAt (Date|{seconds}),
 *         trackingCode, whatsappLink }
 */
export async function createPost(data) {
  const { companyId, createdBy, caption, mediaUrls = [], platforms = [],
          status, scheduledAt, trackingCode } = data
  if (!platforms.length) throw new Error('Select at least one platform.')

  const { data: accounts } = await supabase
    .from('social_accounts')
    .select('id, platform, status')
    .eq('company_id', companyId)
  const accountByPlatform = {}
  for (const a of accounts || []) accountByPlatform[a.platform] = a

  const scheduledIso = scheduledAt instanceof Date
    ? scheduledAt.toISOString()
    : (scheduledAt?.seconds ? new Date(scheduledAt.seconds * 1000).toISOString() : null)

  const imageUrl = mediaUrls.find((u) => /\.(jpg|jpeg|png|gif|webp)$/i.test(u)) || null
  const videoUrl = mediaUrls.find((u) => /\.(mp4|mov|quicktime)$/i.test(u)) || null

  let firstId = null
  for (const platform of platforms) {
    const acc = accountByPlatform[platform]
    if (!acc) continue // platform not connected
    const publishNow = status === 'publishing'
    const out = await api('/api/posts', {
      method: 'POST',
      body: {
        userId: createdBy,
        companyId,
        socialAccountId: acc.pageId || acc.id, // external id (FB page / YT channel / TikTok open_id)
        platform,
        message: caption,
        imageUrl, videoUrl,
        scheduledAt: publishNow ? null : scheduledIso,
        publishNow,
        status: status === 'draft' ? 'draft' : undefined,
        trackingCode: trackingCode || null,
      },
    })
    firstId ||= out.id
  }
  if (!firstId) throw new Error('No connected account for the selected platforms.')
  return { id: firstId }
}

export async function updatePost(postId, data) {
  // A retry (status: 'publishing') republishes via the server.
  if (data.status === 'publishing') {
    await api(`/api/posts/${postId}/publish-now`, { method: 'POST' })
    return
  }
  const body = {}
  if (data.caption !== undefined) body.message = data.caption
  if (data.scheduledAt !== undefined) {
    body.scheduledAt = data.scheduledAt instanceof Date
      ? data.scheduledAt.toISOString()
      : (data.scheduledAt?.seconds ? new Date(data.scheduledAt.seconds * 1000).toISOString() : null)
  }
  await api(`/api/posts/${postId}`, { method: 'PATCH', body })
}

export async function deletePost(postId) {
  await api(`/api/posts/${postId}`, { method: 'DELETE' })
}

// ── WhatsApp auto-reply rules ──────────────────────────────────
const ruleRow = (r) => ({
  id: r.id,
  keyword: r.keyword,
  reply: r.reply_text,
  ruleType: r.rule_type,
  active: r.is_active,
  createdAt: ts(r.created_at),
})

export async function getWhatsappRules(companyId) {
  const { data } = await supabase
    .from('whatsapp_rules')
    .select('*')
    .eq('company_id', companyId)    .order('created_at', { ascending: false })
  return snapList((data || []).map(ruleRow))
}

export async function createWhatsappRule(data) {
  const { data: row, error } = await supabase
    .from('whatsapp_rules')
    .insert({
      company_id: data.companyId,
      keyword: data.keyword,
      reply_text: data.reply,
      rule_type: data.ruleType || 'keyword_reply',
      is_active: data.active ?? true,
    })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  return { id: row.id }
}

export async function updateWhatsappRule(ruleId, upd) {
  const fields = {}
  if (upd.keyword !== undefined) fields.keyword = upd.keyword
  if (upd.reply !== undefined) fields.reply_text = upd.reply
  if (upd.active !== undefined) fields.is_active = upd.active
  const { error } = await supabase.from('whatsapp_rules').update(fields).eq('id', ruleId)
  if (error) throw new Error(error.message)
}

export async function deleteWhatsappRule(ruleId) {
  const { error } = await supabase.from('whatsapp_rules').delete().eq('id', ruleId)
  if (error) throw new Error(error.message)
}

// ── notifications ──────────────────────────────────────────────
export async function createNotification(companyId, { type, title, message, link = null }) {
  const { error } = await supabase.from('notifications').insert({
    company_id: companyId,
    type, title, message, link,
  })
  if (error) throw new Error(error.message)
}

// ── activity (legacy; kept for compatibility) ──────────────────
export async function getActivityLogs(_companyId) {
  return snapList([])
}

// ── click stats (Order on WhatsApp) ────────────────────────────
export async function getClickStats(companyId) {
  try {
    return await api(`/api/posts/clicks?companyId=${companyId}`)
  } catch {
    return { byPost: {}, total: 0 }
  }
}
