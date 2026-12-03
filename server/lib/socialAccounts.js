'use strict'
const { supabase }        = require('./supabase')
const { encrypt, decrypt } = require('./crypto')

const TABLE = 'social_accounts'
const TOKEN_TABLE = 'social_tokens'

async function saveSocialAccount({ companyId, userId, platform, pageId, pageName, pageToken }) {
  const id = `${companyId}_${platform}_${pageId}`

  // Save account (no token)
  const { error: accErr } = await supabase.from(TABLE).upsert({
    id, company_id: companyId, user_id: userId,
    platform, page_id: pageId, page_name: pageName,
    status: 'connected', connected_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  })
  if (accErr) throw new Error(accErr.message)

  // Save encrypted token separately
  const { error: tokErr } = await supabase.from(TOKEN_TABLE).upsert({
    id, company_id: companyId, platform,
    access_token_encrypted: encrypt(pageToken),
    updated_at: new Date().toISOString(),
  })
  if (tokErr) throw new Error(tokErr.message)

  return id
}

async function getSocialAccount(companyId, platform, pageId) {
  const id = `${companyId}_${platform}_${pageId}`
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).single()
  if (error) return null
  return data
}

async function getSocialAccountsForCompany(companyId) {
  const { data, error } = await supabase.from(TABLE)
    .select('*').eq('company_id', companyId)
  if (error) throw new Error(error.message)
  return data || []
}

async function decryptToken(companyId, platform, pageId) {
  const id = `${companyId}_${platform}_${pageId}`
  const { data, error } = await supabase.from(TOKEN_TABLE)
    .select('access_token_encrypted').eq('id', id).single()
  if (error || !data) throw new Error(`No token found for ${platform}/${pageId}`)
  return decrypt(data.access_token_encrypted)
}

async function setStatus(companyId, platform, pageId, status) {
  const id = `${companyId}_${platform}_${pageId}`
  const { error } = await supabase.from(TABLE)
    .update({ status, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw new Error(error.message)
}

async function disconnectAccount(companyId, platform, pageId) {
  return setStatus(companyId, platform, pageId, 'disconnected')
}

module.exports = {
  saveSocialAccount, getSocialAccount, getSocialAccountsForCompany,
  decryptToken, setStatus, disconnectAccount,
}
