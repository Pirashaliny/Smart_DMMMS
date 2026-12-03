/**
 * All secrets and config params in one place.
 * Secrets live in Google Secret Manager:  firebase functions:secrets:set NAME
 * Params are asked for on first deploy (or set in functions/.env.<project>).
 */
const { defineSecret, defineString } = require('firebase-functions/params')

const META_APP_ID           = defineSecret('META_APP_ID')
const META_APP_SECRET       = defineSecret('META_APP_SECRET')
const ANTHROPIC_API_KEY     = defineSecret('ANTHROPIC_API_KEY')
const TOKEN_ENC_KEY         = defineSecret('TOKEN_ENC_KEY')        // base64, 32 bytes
const OAUTH_STATE_SECRET    = defineSecret('OAUTH_STATE_SECRET')   // any long random string
const WHATSAPP_VERIFY_TOKEN = defineSecret('WHATSAPP_VERIFY_TOKEN')

/** Public URL of the web app, e.g. https://app.smartmark.lk (no trailing slash). */
const APP_URL = defineString('APP_URL')
/** Full URL of the metaOAuthCallback function (must match the Meta app's Valid OAuth Redirect URIs). */
const META_REDIRECT_URI = defineString('META_REDIRECT_URI')
/** Meta Graph API version. Check https://developers.facebook.com/docs/graph-api/changelog before each release. */
const META_GRAPH_VERSION = defineString('META_GRAPH_VERSION', { default: 'v23.0' })
/**
 * Facebook Login for Business configuration ID (Meta app → Facebook Login for Business →
 * Configurations). Business-type apps ask for permissions through this config, not `scope`.
 * Not a secret. Leave empty only for apps that use classic Facebook Login.
 */
const META_LOGIN_CONFIG_ID = defineString('META_LOGIN_CONFIG_ID', { default: '' })

const REGION = 'asia-south1'
const AI_MODEL = 'claude-opus-5-5'

module.exports = {
  META_APP_ID, META_APP_SECRET, ANTHROPIC_API_KEY, TOKEN_ENC_KEY,
  OAUTH_STATE_SECRET, WHATSAPP_VERIFY_TOKEN,
  APP_URL, META_REDIRECT_URI, META_GRAPH_VERSION, META_LOGIN_CONFIG_ID,
  REGION, AI_MODEL,
}
