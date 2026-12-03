/**
 * API wrappers — calls our Express backend (port 3001) instead of Firebase Cloud Functions.
 * Drop-in replacement so all V2 pages work without Blaze plan.
 */
import { getAuth } from 'firebase/auth'

const SERVER = 'http://localhost:3001'

async function getUid() {
  const auth = getAuth()
  return auth.currentUser?.uid || null
}

async function call(path, data = {}) {
  const auth   = getAuth()
  const userId  = auth.currentUser?.uid   || null
  const userName = auth.currentUser?.displayName || null
  const userEmail = auth.currentUser?.email || null
  const res = await fetch(`${SERVER}${path}`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ ...data, userId, userName, userEmail }),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'Request failed')
  return json
}

async function get(path) {
  const res = await fetch(`${SERVER}${path}`)
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'Request failed')
  return json
}

export const api = {
  createCompany:       (data) => call('/api/companies/create', data),
  addMember:           (data) => call('/api/companies/add-member', data),
  removeMember:        (data) => call('/api/companies/remove-member', data),
  generateCaption:     (data) => call('/api/ai/caption', data),
  schedulePost:        (data) => call('/api/posts', data),
  cancelPost:          (data) => call('/api/posts/cancel', data),
  retryPost:           (data) => call('/api/posts/retry', data),
  metaAuthUrl:         (data) => call('/api/meta/auth-url', data),
  listMetaAssets:      (data) => call('/api/meta/assets', data),
  connectMetaAssets:   (data) => call('/api/meta/connect', data),
  disconnectChannel:   (data) => call('/api/meta/disconnect', data),
  adminConnectWhatsApp:(data) => call('/api/admin/whatsapp', data),
  adminSetPlan:        (data) => call('/api/admin/set-plan', data),
  adminFindCompanies:  (data) => get(`/api/admin/companies?q=${data?.q || ''}`),
}

/** Human-readable error message */
export function errorMessage(err) {
  if (!err) return 'Something went wrong.'
  const map = {
    'auth/invalid-credential':    'Wrong email or password.',
    'auth/email-already-in-use':  'An account with this email already exists.',
    'auth/weak-password':         'Password must be at least 8 characters.',
    'auth/too-many-requests':     'Too many attempts. Please wait a minute.',
  }
  return map[err.code] || err.message?.replace(/^Firebase: /, '') || 'Something went wrong.'
}
