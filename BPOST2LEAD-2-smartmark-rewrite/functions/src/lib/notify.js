const { db, FieldValue } = require('./firebase')

/** In-app notification for everyone in the company. */
async function notify(companyId, { type = 'info', title, message, link = null }) {
  await db.collection('companies').doc(companyId).collection('notifications').add({
    type, title, message, link, read: false, createdAt: FieldValue.serverTimestamp(),
  })
}

module.exports = { notify }
