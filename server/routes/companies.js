'use strict'
const express  = require('express')
const { supabase } = require('../lib/supabase')
const router   = express.Router()

// POST /api/companies/create — pure Supabase (no Firestore mirror)
router.post('/create', async (req, res) => {
  try {
    const { userId, name, industry, logoUrl, email, phone, whatsappNumber, website,
            address, country, description, userName, userEmail,
            city, brandVoice, languages, products, audience } = req.body
    if (!userId || !name) return res.status(400).json({ error: 'userId and name required' })

    // 1. Upsert user
    await supabase.from('users').upsert({
      id: userId, name: userName || null, email: userEmail || null,
    }, { onConflict: 'id' })

    // 2. Create company
    const { data, error } = await supabase.from('companies').insert({
      owner_id: userId, name, industry,
      logo_url: logoUrl, email, phone,
      whatsapp_number: (whatsappNumber || '').replace(/[^\d]/g, '') || null,
      city, brand_voice: brandVoice, languages: languages || null,
      products, audience, website, address, country, description,
    }).select().single()
    if (error) throw new Error(error.message)
    const companyId = data.id

    // 3. Membership (owner) + active company pointer
    await supabase.from('user_companies').upsert({
      user_id: userId, company_id: companyId, active: true, role: 'owner',
    }, { onConflict: 'user_id,company_id' })
    await supabase.from('users')
      .update({ active_company_id: companyId })
      .eq('id', userId)

    res.json({ success: true, companyId })
  } catch (err) {
    console.error('[companies/create]', err.message)
    res.status(500).json({ error: err.message })
  }
})

// GET /api/companies?userId= — companies of a user + active flag
router.get('/', async (req, res) => {
  try {
    const { userId } = req.query
    if (!userId) return res.status(400).json({ error: 'userId required' })
    const { data, error } = await supabase
      .from('user_companies')
      .select('companies(*), active, role')
      .eq('user_id', userId)
    if (error) throw new Error(error.message)
    const companies = (data || [])
      .map((row) => ({ ...row.companies, active: row.active, role: row.role }))
      .filter((c) => c && c.id)
    res.json({ companies })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/companies/active — switch active company
router.patch('/active', async (req, res) => {
  try {
    const { userId, companyId } = req.body
    if (!userId || !companyId) return res.status(400).json({ error: 'userId and companyId required' })
    // Deactivate all, activate the chosen one
    await supabase.from('user_companies').update({ active: false }).eq('user_id', userId)
    await supabase.from('user_companies').update({ active: true })
      .eq('user_id', userId).eq('company_id', companyId)
    await supabase.from('users').update({ active_company_id: companyId }).eq('id', userId)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// PATCH /api/companies/:id — update profile (incl. whatsapp number)
router.patch('/:id', async (req, res) => {
  try {
    const fields = {}
// PATCH update: city / brandVoice / languages / products / audience
    const map = {
      name: 'name', industry: 'industry', logoUrl: 'logo_url', email: 'email',
      phone: 'phone', website: 'website', address: 'address', country: 'country',
      description: 'description', city: 'city', brandVoice: 'brand_voice',
      languages: 'languages', products: 'products', audience: 'audience',
    }
    for (const [k, col] of Object.entries(map)) {
      if (req.body[k] !== undefined) fields[col] = req.body[k]
    }
    if (req.body.whatsappNumber !== undefined)
      fields.whatsapp_number = String(req.body.whatsappNumber || '').replace(/[^\d]/g, '') || null
    const { error } = await supabase.from('companies').update(fields).eq('id', req.params.id)
    if (error) throw new Error(error.message)
    res.json({ success: true })
  } catch (err) {
    res.status(400).json({ error: err.message })
  }
})

// DELETE /api/companies/:id — owner only; deletes company + memberships + posts
router.delete('/:id', async (req, res) => {
  try {
    const { userId } = req.body || {}
    const { data: company, error } = await supabase
      .from('companies').select('id, owner_id').eq('id', req.params.id).single()
    if (error || !company) return res.status(404).json({ error: 'Company not found' })
    if (userId && company.owner_id !== userId)
      return res.status(403).json({ error: 'Only the owner can delete this company' })
    await supabase.from('scheduled_posts').delete().eq('company_id', req.params.id)
    await supabase.from('user_companies').delete().eq('company_id', req.params.id)
    await supabase.from('companies').delete().eq('id', req.params.id)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/companies/add-member
router.post('/add-member', async (req, res) => {
  try {
    const { companyId, email, role } = req.body
    const { data: user } = await supabase.from('users').select('id').eq('email', email).single()
    if (!user) return res.status(404).json({ error: 'User not found' })
    await supabase.from('user_companies').upsert({
      user_id: user.id, company_id: companyId, role: role || 'editor',
    }, { onConflict: 'user_id,company_id' })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/companies/remove-member
router.post('/remove-member', async (req, res) => {
  try {
    const { companyId, userId } = req.body
    await supabase.from('user_companies').delete()
      .eq('company_id', companyId).eq('user_id', userId)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router
