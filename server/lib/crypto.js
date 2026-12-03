'use strict'
/**
 * AES-256-GCM encrypt / decrypt helpers.
 * Key must be a 64-char hex string (32 bytes).
 */
const crypto = require('crypto')

const ALG  = 'aes-256-gcm'
const IV_LEN  = 12   // 96-bit IV recommended for GCM
const TAG_LEN = 16

function keyBuf() {
  const hex = process.env.TOKEN_ENCRYPTION_KEY
  if (!hex || hex.length !== 64) throw new Error('TOKEN_ENCRYPTION_KEY must be a 64-char hex string')
  return Buffer.from(hex, 'hex')
}

/** Returns a base64 string: iv(12) + tag(16) + ciphertext */
function encrypt(plaintext) {
  const iv     = crypto.randomBytes(IV_LEN)
  const cipher = crypto.createCipheriv(ALG, keyBuf(), iv)
  const enc    = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const tag    = cipher.getAuthTag()
  return Buffer.concat([iv, tag, enc]).toString('base64')
}

/** Returns the original plaintext string */
function decrypt(b64) {
  const buf    = Buffer.from(b64, 'base64')
  const iv     = buf.slice(0, IV_LEN)
  const tag    = buf.slice(IV_LEN, IV_LEN + TAG_LEN)
  const enc    = buf.slice(IV_LEN + TAG_LEN)
  const decipher = crypto.createDecipheriv(ALG, keyBuf(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8')
}

module.exports = { encrypt, decrypt }
