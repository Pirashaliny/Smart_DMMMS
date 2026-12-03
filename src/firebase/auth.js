// Auth — Supabase (was Firebase). Same exported function names so pages keep working.
// Supabase errors are mapped to the old Firebase error codes (auth/...) for the
// existing error-message maps in Login.jsx / Register.jsx.
import { supabase } from '../lib/supabaseClient'

function mapError(err) {
  const msg = String(err?.message || '')
  if (msg.includes('Invalid login credentials'))
    return Object.assign(new Error(msg), { code: 'auth/invalid-credential' })
  if (msg.includes('already registered') || msg.includes('already exists'))
    return Object.assign(new Error(msg), { code: 'auth/email-already-in-use' })
  if (msg.includes('Password should be at least'))
    return Object.assign(new Error(msg), { code: 'auth/weak-password' })
  if (msg.includes('rate limit') || msg.includes('too many'))
    return Object.assign(new Error(msg), { code: 'auth/too-many-requests' })
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError'))
    return Object.assign(new Error(msg), { code: 'auth/network-request-failed' })
  if (msg.includes('Email not confirmed'))
    return Object.assign(new Error(msg), { code: 'auth/email-not-verified' })
  return Object.assign(new Error(msg), { code: 'auth/unknown' })
}

function shapeUser(u) {
  if (!u) return null
  return {
    uid: u.id,
    id: u.id,
    email: u.email,
    displayName: u.user_metadata?.full_name || u.user_metadata?.name || null,
    photoURL: u.user_metadata?.avatar_url || null,
    emailVerified: !!u.email_confirmed_at,
    _raw: u,
  }
}

/** Create a new user with email/password. */
export async function registerWithEmail(name, email, password) {
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: name, name } },
  })
  if (error) throw mapError(error)
  return shapeUser(data.user)
}

/** Sign in with email/password. */
export async function loginWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw mapError(error)
  return shapeUser(data.user)
}

/** Sign in / register with Google (needs the Google provider enabled in Supabase). */
export async function loginWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw mapError(error)
  // Redirects to Google — nothing else to do here.
}

/** Send a password-reset email. */
export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  })
  if (error) throw mapError(error)
}

/** Sign out the current user. */
export async function logout() {
  await supabase.auth.signOut()
}

/** Resend the verification email. */
export async function resendVerification() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user?.email) throw new Error('No session')
  const { error } = await supabase.auth.resend({ type: 'signup', email: session.user.email })
  if (error) throw mapError(error)
}

/** Current session user (shaped), or null — synchronous snapshot is unavailable in v2. */
export function currentUser() {
  return null
}

/** Listen to auth state changes: cb(shapedUser | null). Returns unsubscribe. */
export function onAuthStateChanged(cb) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    cb(shapeUser(session?.user || null))
  })
  // Fire once with the current session
  supabase.auth.getSession().then(({ data: { session } }) => {
    cb(shapeUser(session?.user || null))
  })
  return () => data.subscription.unsubscribe()
}

/** Reload the session (used by VerifyEmail polling). */
export async function reloadCurrentUser() {
  await supabase.auth.refreshSession()
  const { data: { session } } = await supabase.auth.getSession()
  return shapeUser(session?.user || null)
}
