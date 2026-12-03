/**
 * Grant or revoke the platform-admin claim (SMART staff only).
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/set-admin.mjs staff@smart.lk [--revoke]
 * The user must log out and in again for the change to apply.
 * Never commit the service account key (it is in .gitignore).
 */
import { createRequire } from 'node:module'
const require = createRequire(new URL('../functions/package.json', import.meta.url))
const { initializeApp, applicationDefault } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')

const [email, flag] = process.argv.slice(2)
if (!email) {
  console.error('Usage: node scripts/set-admin.mjs <email> [--revoke]')
  process.exit(1)
}
initializeApp({ credential: applicationDefault() })
const auth = getAuth()
const user = await auth.getUserByEmail(email)
const claims = { ...(user.customClaims || {}) }
if (flag === '--revoke') delete claims.admin
else claims.admin = true
await auth.setCustomUserClaims(user.uid, claims)
console.log(`${flag === '--revoke' ? 'Revoked' : 'Granted'} admin for ${email} (${user.uid}).`)
