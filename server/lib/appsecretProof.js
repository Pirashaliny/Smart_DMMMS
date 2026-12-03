'use strict'
const crypto = require('crypto')

/**
 * Compute appsecret_proof for Meta Graph API calls.
 * appsecret_proof = HMAC-SHA256(app_secret, access_token)
 */
function appsecretProof(accessToken) {
  return crypto
    .createHmac('sha256', process.env.FB_APP_SECRET)
    .update(accessToken)
    .digest('hex')
}

module.exports = { appsecretProof }
