'use strict'
/**
 * Firestore admin client — shared singleton.
 * Uses Application Default Credentials when deployed,
 * or a service account key file for local dev.
 *
 * To use locally:
 *   1. Firebase console → Project settings → Service accounts → Generate new private key
 *   2. Save as server/serviceAccountKey.json  (already in .gitignore)
 *   3. Set GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json in server/.env
 *      OR set FIREBASE_PROJECT_ID and let the emulator handle it
 */
const admin = require('firebase-admin')

if (!admin.apps.length) {
  const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
  const resolvedPath = keyPath ? require('path').resolve(__dirname, '..', keyPath) : null
  const hasKeyFile = resolvedPath && require('fs').existsSync(resolvedPath)

  if (hasKeyFile) {
    admin.initializeApp({
      credential: admin.credential.cert(require(resolvedPath)),
    })
  } else if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_PROJECT_ID) {
    admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID || 'dmm-saas' })
  } else if (keyPath) {
    console.warn(`[firestore] ${resolvedPath} not found — Firestore disabled until serviceAccountKey.json is added or FIRESTORE_EMULATOR_HOST is set.`)
    module.exports = { db: null, admin }
    return
  } else {
    admin.initializeApp()
  }
}

const db = admin.firestore()
module.exports = { db, admin }
