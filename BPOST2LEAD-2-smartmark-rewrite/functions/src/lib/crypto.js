/**
 * Token encryption (AES-256-GCM) and signed OAuth state (HMAC-SHA256).
 */
const crypto = require('crypto')
const { TOKEN_ENC_KEY, OAUTH_STATE_SECRET } = require('./config')

function key() {
  const k = Buffer.from(TOKEN_ENC_KEY.value(), 'base64')
  if (k.length !== 32) throw new Error('TOKEN_ENC_KEY must be 32 bytes, base64-encoded.')
  return k
}

function encrypt(plain) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return ['v1', iv.toString('base64'), tag.toString('base64'), ct.toString('base64')].join(':')
}

function decrypt(payload) {
  const [v, iv, tag, ct] = String(payload).split(':')
  if (v !== 'v1') throw new Error('Unknown token format.')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'))
  decipher.setAuthTag(Buffer.from(tag, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(ct, 'base64')), decipher.final()]).toString('utf8')
}

function hmac(data) {
  return crypto.createHmac('sha256', OAUTH_STATE_SECRET.value()).update(data).digest('base64url')
}

/** Sign a small JSON payload that expires after ttlSeconds. */
function signState(payload, ttlSeconds = 600) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + ttlSeconds * 1000 })).toString('base64url')
  return `${body}.${hmac(body)}`
}

/** Returns the payload or throws if tampered with or expired. */
function verifyState(state) {
  const [body, sig] = String(state || '').split('.')
  if (!body || !sig) throw new Error('Invalid state.')
  const expected = hmac(body)
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    throw new Error('Invalid state signature.')
  }
  const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  if (!payload.exp || payload.exp < Date.now()) throw new Error('State expired. Please try again.')
  return payload
}

/** Verify Meta's X-Hub-Signature-256 header over the raw request body. */
function verifyMetaSignature(rawBody, header, appSecret) {
  if (!rawBody || !header || !header.startsWith('sha256=')) return false
  const expected = 'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')
  const a = Buffer.from(header)
  const b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

function randomId(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex')
}

module.exports = { encrypt, decrypt, signState, verifyState, verifyMetaSignature, randomId }
