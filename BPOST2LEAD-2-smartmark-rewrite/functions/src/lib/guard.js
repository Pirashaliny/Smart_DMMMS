/**
 * Authorization helpers used by every callable. Never trust a companyId from the
 * client without checking membership here.
 */
const { HttpsError } = require('firebase-functions/v2/https')
const { db } = require('./firebase')
const { isPlanUsable } = require('../plans')

const ROLE_RANK = { viewer: 1, editor: 2, admin: 3, owner: 4 }

function requireAuth(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Please log in.')
  if (request.auth.token.email_verified === false) {
    throw new HttpsError('permission-denied', 'Please verify your email first.')
  }
  return request.auth.uid
}

function requireAdmin(request) {
  requireAuth(request)
  if (request.auth.token.admin !== true) throw new HttpsError('permission-denied', 'Platform admin only.')
  return request.auth.uid
}

function requireString(value, name, max = 2000) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpsError('invalid-argument', `${name} is required.`)
  if (value.length > max) throw new HttpsError('invalid-argument', `${name} is too long.`)
  return value.trim()
}

/**
 * Loads the company and the caller's membership; throws unless role >= minRole.
 * Returns { company, companyRef, member }.
 */
async function requireMember(uid, companyId, minRole = 'viewer') {
  requireString(companyId, 'companyId', 128)
  const companyRef = db.collection('companies').doc(companyId)
  const [companySnap, memberSnap] = await Promise.all([
    companyRef.get(),
    companyRef.collection('members').doc(uid).get(),
  ])
  if (!companySnap.exists || !memberSnap.exists) {
    throw new HttpsError('permission-denied', 'You are not a member of this company.')
  }
  const member = memberSnap.data()
  if ((ROLE_RANK[member.role] || 0) < ROLE_RANK[minRole]) {
    throw new HttpsError('permission-denied', `This needs the ${minRole} role or higher.`)
  }
  return { company: { id: companySnap.id, ...companySnap.data() }, companyRef, member }
}

function requireUsablePlan(company) {
  if (!isPlanUsable(company)) {
    throw new HttpsError('failed-precondition', 'Your plan has expired or is suspended. Please renew to continue.')
  }
}

module.exports = { ROLE_RANK, requireAuth, requireAdmin, requireString, requireMember, requireUsablePlan }
