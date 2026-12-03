/**
 * Company lifecycle and team membership. Companies and members are created
 * only here (server side), so Firestore rules can trust membership documents.
 */
const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { auth, db, FieldValue, Timestamp } = require('./lib/firebase')
const { requireAuth, requireMember, requireString, ROLE_RANK } = require('./lib/guard')
const { TRIAL_DAYS, COMPANIES_PER_OWNER, COMPANIES_PER_AGENCY_OWNER, limitsFor } = require('./plans')

const LANGS = ['en', 'ta', 'si', 'tanglish', 'singlish']
const VOICES = ['friendly', 'professional', 'fun', 'premium']
const ASSIGNABLE_ROLES = ['admin', 'editor', 'viewer']

function cleanProfile(data = {}) {
  const languages = Array.isArray(data.languages) ? data.languages.filter((l) => LANGS.includes(l)) : []
  const whatsappNumber = String(data.whatsappNumber || '').replace(/[^\d]/g, '')
  if (whatsappNumber && (whatsappNumber.length < 9 || whatsappNumber.length > 15)) {
    throw new HttpsError('invalid-argument', 'WhatsApp number must include the country code, e.g. 94771234567.')
  }
  const opt = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  return {
    name: requireString(data.name, 'Business name', 120),
    industry: opt(data.industry, 80),
    description: opt(data.description, 1000),
    products: opt(data.products, 2000),
    audience: opt(data.audience, 500),
    city: opt(data.city, 80),
    languages: languages.length ? languages : ['en'],
    brandVoice: VOICES.includes(data.brandVoice) ? data.brandVoice : 'friendly',
    whatsappNumber,
    timezone: 'Asia/Colombo',
  }
}

exports.createCompany = onCall(async (request) => {
  const uid = requireAuth(request)
  const profile = cleanProfile(request.data)

  const owned = await db.collection('companies').where('ownerId', '==', uid).get()
  const hasAgency = owned.docs.some((d) => ['agency', 'dfy'].includes(d.data().plan) && d.data().planStatus === 'active')
  const max = hasAgency ? COMPANIES_PER_AGENCY_OWNER : COMPANIES_PER_OWNER
  if (owned.size >= max) {
    throw new HttpsError('resource-exhausted', `Your plan allows ${max} companies. Upgrade to Agency for more.`)
  }

  const user = await auth.getUser(uid)
  const companyRef = db.collection('companies').doc()
  const batch = db.batch()
  batch.set(companyRef, {
    ...profile,
    ownerId: uid,
    plan: 'trial',
    planStatus: 'active',
    trialEndsAt: Timestamp.fromMillis(Date.now() + TRIAL_DAYS * 86400 * 1000),
    createdAt: FieldValue.serverTimestamp(),
  })
  batch.set(companyRef.collection('members').doc(uid), {
    uid, role: 'owner', email: user.email || '', name: user.displayName || '', addedAt: FieldValue.serverTimestamp(),
  })
  batch.set(db.collection('users').doc(uid), { activeCompanyId: companyRef.id }, { merge: true })
  // Default auto-replies so WhatsApp works the moment it is connected.
  const replies = companyRef.collection('autoReplies')
  batch.set(replies.doc(), {
    type: 'welcome', keywords: [], active: true, priority: 100,
    reply: `Hi! 👋 Thanks for contacting ${profile.name}. We will reply shortly. Please tell us which product you are interested in.`,
  })
  batch.set(replies.doc(), {
    type: 'keyword', keywords: ['price', 'vilai', 'விலை', 'mila', 'මිල', 'how much'], active: true, priority: 10,
    reply: 'Thanks for asking! Please send a screenshot or the name of the item and we will share the price right away.',
  })
  await batch.commit()
  return { companyId: companyRef.id }
})

exports.addMember = onCall(async (request) => {
  const uid = requireAuth(request)
  const { companyId, email, role } = request.data || {}
  const { company, companyRef } = await requireMember(uid, companyId, 'admin')
  if (!ASSIGNABLE_ROLES.includes(role)) throw new HttpsError('invalid-argument', 'Role must be admin, editor or viewer.')

  let target
  try {
    target = await auth.getUserByEmail(requireString(email, 'Email', 200).toLowerCase())
  } catch {
    throw new HttpsError('not-found', 'No SMARTMARK account with that email. Ask them to sign up first.')
  }
  const members = await companyRef.collection('members').get()
  if (!members.docs.some((d) => d.id === target.uid) && members.size >= limitsFor(company.plan).members) {
    throw new HttpsError('resource-exhausted', 'Team member limit reached for your plan.')
  }
  const existing = members.docs.find((d) => d.id === target.uid)
  if (existing?.data().role === 'owner') throw new HttpsError('failed-precondition', 'The owner role cannot be changed.')

  await companyRef.collection('members').doc(target.uid).set({
    uid: target.uid, role, email: target.email || '', name: target.displayName || '', addedAt: FieldValue.serverTimestamp(),
  }, { merge: true })
  return { uid: target.uid }
})

exports.removeMember = onCall(async (request) => {
  const uid = requireAuth(request)
  const { companyId, memberUid } = request.data || {}
  const { companyRef, member } = await requireMember(uid, companyId, 'admin')
  const ref = companyRef.collection('members').doc(requireString(memberUid, 'memberUid', 128))
  const snap = await ref.get()
  if (!snap.exists) return { removed: false }
  if (snap.data().role === 'owner') throw new HttpsError('failed-precondition', 'The owner cannot be removed.')
  if (ROLE_RANK[snap.data().role] >= ROLE_RANK[member.role] && member.role !== 'owner') {
    throw new HttpsError('permission-denied', 'You cannot remove someone with the same or higher role.')
  }
  await ref.delete()
  return { removed: true }
})
