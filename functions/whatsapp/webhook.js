const admin = require('firebase-admin')
const axios  = require('axios')

const db = admin.firestore()

const VERIFY_TOKEN   = process.env.WHATSAPP_VERIFY_TOKEN || 'dmm_whatsapp_verify'
const WA_API_VERSION = 'v19.0'

/**
 * WhatsApp Cloud API webhook.
 * GET  → webhook verification (Meta challenge-response)
 * POST → incoming message handling + auto-reply
 */
async function whatsappWebhook(req, res) {
  if (req.method === 'GET') {
    return handleVerification(req, res)
  }
  if (req.method === 'POST') {
    return handleIncomingMessage(req, res)
  }
  res.sendStatus(405)
}

function handleVerification(req, res) {
  const mode      = req.query['hub.mode']
  const token     = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('WhatsApp webhook verified.')
    return res.status(200).send(challenge)
  }
  res.sendStatus(403)
}

async function handleIncomingMessage(req, res) {
  res.sendStatus(200) // Acknowledge immediately

  try {
    const body = req.body
    const entry = body?.entry?.[0]
    const changes = entry?.changes?.[0]
    const value = changes?.value

    if (!value?.messages) return

    const message      = value.messages[0]
    const from         = message.from  // sender's phone number
    const phoneNumberId = value.metadata.phone_number_id
    const text         = message.text?.body || ''

    // Find which company owns this phone number
    const acctSnap = await db.collection('socialAccounts')
      .where('platform', '==', 'whatsapp')
      .where('status', '==', 'connected')
      .get()

    for (const acctDoc of acctSnap.docs) {
      const companyId = acctDoc.data().companyId

      // Get the token for this company's WhatsApp
      const tokenDoc = await db.collection('socialTokens').doc(`${companyId}_whatsapp`).get()
      if (!tokenDoc.exists) continue

      const { accessToken } = tokenDoc.data()

      // Check auto-reply rules
      const rulesSnap = await db.collection('whatsappRules')
        .where('companyId', '==', companyId)
        .where('isActive', '==', true)
        .get()

      let replyText = null

      for (const ruleDoc of rulesSnap.docs) {
        const rule = ruleDoc.data()
        if (
          rule.ruleType === 'keyword_reply' &&
          text.toLowerCase().includes(rule.keyword.toLowerCase())
        ) {
          replyText = rule.replyText
          break
        }
        if (rule.ruleType === 'welcome' && !replyText) {
          replyText = rule.replyText
        }
      }

      if (replyText) {
        await sendWhatsAppMessage(phoneNumberId, from, replyText, accessToken)
      }

      // Log the incoming message
      await db.collection('activityLogs').add({
        companyId,
        action: 'whatsapp_message_received',
        detail: `From ${from}: ${text.slice(0, 100)}`,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      })
    }
  } catch (err) {
    console.error('WhatsApp webhook error:', err.message)
  }
}

async function sendWhatsAppMessage(phoneNumberId, to, text, accessToken) {
  await axios.post(
    `https://graph.facebook.com/${WA_API_VERSION}/${phoneNumberId}/messages`,
    {
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body: text },
    },
    {
      headers: {
        Authorization:  `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    },
  )
}

module.exports = { whatsappWebhook }
