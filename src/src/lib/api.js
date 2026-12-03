/** Typed-ish wrappers for every Cloud Function. All sensitive actions go through here. */
import { httpsCallable } from 'firebase/functions'
import { functions } from './firebase'

const call = (name) => async (data) => (await httpsCallable(functions, name, { timeout: 300000 })(data)).data

export const api = {
  createCompany: call('createCompany'),
  addMember: call('addMember'),
  removeMember: call('removeMember'),
  generateCaption: call('generateCaption'),
  schedulePost: call('schedulePost'),
  cancelPost: call('cancelPost'),
  retryPost: call('retryPost'),
  metaAuthUrl: call('metaAuthUrl'),
  listMetaAssets: call('listMetaAssets'),
  connectMetaAssets: call('connectMetaAssets'),
  disconnectChannel: call('disconnectChannel'),
  adminConnectWhatsApp: call('adminConnectWhatsApp'),
  adminSetPlan: call('adminSetPlan'),
  adminFindCompanies: call('adminFindCompanies'),
}

/** Human-readable message from a Firebase callable/auth error. */
export function errorMessage(err) {
  if (!err) return 'Something went wrong.'
  const map = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password must be at least 8 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a minute.',
  }
  return map[err.code] || err.message?.replace(/^Firebase: /, '') || 'Something went wrong.'
}
