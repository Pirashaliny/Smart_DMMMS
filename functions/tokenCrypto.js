const crypto = require('crypto')

function decrypt(encryptedBase64) {
  const buffer = Buffer.from(encryptedBase64, 'base64')
  const iv = buffer.slice(0, 12)
  const tag = buffer.slice(-16)
  const ciphertext = buffer.slice(12, -16)
  const key = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY, 'hex')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  return plaintext.toString('utf8')
}

module.exports = { decrypt }