/**
 * Client-side wrappers for Firebase Cloud Functions.
 * All social-token operations and publishing go through Cloud Functions,
 * so access tokens are never exposed to the browser.
 */
import { httpsCallable } from 'firebase/functions'
import { functions } from '../firebase/firebaseConfig'

/** Trigger an immediate publish of a post (called by the user via "Publish Now"). */
export const publishPostNow = httpsCallable(functions, 'publishPostNow')

/** Retry a failed post. */
export const retryPost = httpsCallable(functions, 'retryPost')

/** Start the OAuth flow for a platform (returns the OAuth redirect URL). */
export const startOAuth = httpsCallable(functions, 'startOAuth')

/** Revoke OAuth tokens for a platform. */
export const revokeOAuth = httpsCallable(functions, 'revokeOAuth')
