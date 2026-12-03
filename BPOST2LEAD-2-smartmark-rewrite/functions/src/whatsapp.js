/**
 * WhatsApp Cloud API webhook: inquiries → leads → auto-reply → attribution.
 * Configure in the Meta app: Callback URL = this function's URL,
 * Verify token = WHATSAPP_VERIFY_TOKEN secret, subscribe to the "messages" field.
 */
const { onRequest } = require('firebase-functions/v2/https')
const { db, FieldValue, Timestamp } = require('./lib/firebase')
const { decrypt, verifyMetaSignature } = require('./lib/crypto')
const { META_APP_SECRET, TOKEN_ENC_KEY, WHATSAPP_VERIFY_TOKEN } = require('./lib/config')
const { notify } = require('./lib/notify')
const { graph } = require('./meta/graph')

const CODE_RE = /#?\b(P-[A-Z0-9]{4})\b/i
const DAY_MS = 24 * 3600 * 1000

function messageText(m) {
  if (m.type === 'text') return m.text?.body || ''
  if (m.type === 'button') return m.button?.text || ''
  if (m.type === 'interactive') return m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || ''
  if (['image', 'video', 'document', 'audio', 'sticker'].includes(m.type)) return m[m.type]?.caption || `[${m.type}]`
  if (m.type === 'location') return '[location]'
  return `[${m.type}]`
}

/** Pick the reply: first matching keyword rule by priority, else welcome (once per 24h). */
function pickReply(rules, text, lead) {
  const lower = text.toLowerCase()
  const active = rules.filter((r) => r.active).sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50))
  for (const r of active) {
    if (r.type === 'keyword' && (r.keywords || []).some((k) => k && lower.includes(String(k).toLowerCase()))) {
      return { reply: r.reply, kind: 'keyword' }
    }
  }
  const lastWelcome = lead?.lastWelcomeAt?.toMillis ? lead.lastWelcomeAt.toMillis() : 0
  const welcome = active.find((r) => r.type === 'welcome')
  if (welcome && Date.now() - lastWelcome > DAY_MS) return { reply: welcome.reply, kind: 'welcome' }
  return null
}

async function handleMessage({ companyId, channelId, phoneNumberId, message, contactName }) {
  const companyRef = db.collection('companies').doc(companyId)
  const phone = String(message.from).replace(/[^\d]/g, '')
  const leadRef = companyRef.collection('leads').doc(phone)
  const msgRef = leadRef.collection('messages').doc(message.id)
  const text = messageText(message).slice(0, 4000)
  // Order the chat by when we received it (ms precision). Meta's timestamp is whole seconds,
  // which put our instant auto-replies before the next customer message. Keep it as sentAt.
  const at = Timestamp.now()
  const sentAt = message.timestamp ? Timestamp.fromMillis(Number(message.timestamp) * 1000) : null

  // Attribution: which post brought this customer?
  let source = null
  const code = text.match(CODE_RE)?.[1]?.toUpperCase()
  if (code) {
    const p = await companyRef.collection('posts').where('trackingCode', '==', code).limit(1).get()
    if (!p.empty) source = { sourceCode: code, sourcePostId: p.docs[0].id }
  }

  const { isNew, lead, duplicate } = await db.runTransaction(async (tx) => {
    const [leadSnap, msgSnap] = await Promise.all([tx.get(leadRef), tx.get(msgRef)])
    if (msgSnap.exists) return { duplicate: true } // Meta retries webhooks; process each message once.
    tx.set(msgRef, { direction: 'in', text, type: message.type, at, sentAt })
    if (!leadSnap.exists) {
      tx.set(leadRef, {
        phone, name: contactName || '', firstMessage: text, lastMessage: text, lastMessageAt: at,
        status: 'new', value: 0, unread: true, channelId, createdAt: FieldValue.serverTimestamp(),
        sourceCode: source?.sourceCode || null, sourcePostId: source?.sourcePostId || null,
      })
      return { isNew: true, lead: null }
    }
    const update = { lastMessage: text, lastMessageAt: at, unread: true }
    if (contactName && !leadSnap.data().name) update.name = contactName
    // Attribute a returning customer to a post the first time they mention a code.
    if (source && !leadSnap.data().sourcePostId) Object.assign(update, source)
    tx.update(leadRef, update)
    return { isNew: false, lead: leadSnap.data() }
  })
  if (duplicate) return

  const rules = (await companyRef.collection('autoReplies').get()).docs.map((d) => d.data())
  const picked = pickReply(rules, text, lead)
  if (picked) {
    const secret = await db.collection('channelSecrets').doc(`${companyId}_${channelId}`).get()
    if (secret.exists) {
      try {
        const token = decrypt(secret.data().tokenEnc)
        const sent = await graph('POST', `/${phoneNumberId}/messages`, {
          messaging_product: 'whatsapp', recipient_type: 'individual', to: phone, type: 'text', text: { body: picked.reply },
        }, { bearer: token, json: true })
        await leadRef.collection('messages').doc(sent.messages?.[0]?.id || `out_${Date.now()}`).set({
          direction: 'out', text: picked.reply, auto: picked.kind, at: Timestamp.now(),
        })
        // A first reply (welcome, or a keyword answer to a brand-new lead) counts as the greeting,
        // so the welcome doesn't arrive later in the middle of the conversation.
        if (picked.kind === 'welcome' || isNew) await leadRef.update({ lastWelcomeAt: FieldValue.serverTimestamp() })
      } catch (e) {
        console.error('auto-reply failed', companyId, e.message)
        if (e.kind === 'auth') {
          await companyRef.collection('channels').doc(channelId).update({ status: 'needs_reauth', lastError: e.message })
        }
      }
    }
  }

  if (isNew) {
    await notify(companyId, {
      type: 'success', title: 'New WhatsApp inquiry',
      message: `${contactName || phone}: ${text.slice(0, 80)}`, link: '/leads',
    })
  }
}

exports.whatsappWebhook = onRequest(
  { secrets: [META_APP_SECRET, TOKEN_ENC_KEY, WHATSAPP_VERIFY_TOKEN], timeoutSeconds: 60 },
  async (req, res) => {
    if (req.method === 'GET') {
      if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === WHATSAPP_VERIFY_TOKEN.value()) {
        return res.status(200).send(String(req.query['hub.challenge'] || ''))
      }
      return res.sendStatus(403)
    }
    if (req.method !== 'POST') return res.sendStatus(405)
    if (!verifyMetaSignature(req.rawBody, req.get('x-hub-signature-256'), META_APP_SECRET.value())) {
      console.warn('whatsappWebhook: bad signature')
      return res.sendStatus(401)
    }

    try {
      for (const entry of req.body?.entry || []) {
        for (const change of entry.changes || []) {
          const value = change.value || {}
          const phoneNumberId = value.metadata?.phone_number_id
          if (!phoneNumberId || !value.messages?.length) continue
          const route = await db.collection('waNumbers').doc(String(phoneNumberId)).get()
          if (!route.exists) {
            console.warn('whatsappWebhook: unknown phone_number_id', phoneNumberId)
            continue
          }
          const { companyId, channelId } = route.data()
          const names = Object.fromEntries((value.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']))
          for (const message of value.messages) {
            await handleMessage({ companyId, channelId, phoneNumberId, message, contactName: names[message.from] })
          }
        }
      }
    } catch (e) {
      // Still 200: Meta would otherwise retry the whole batch; duplicates are de-duplicated anyway.
      console.error('whatsappWebhook processing error', e)
    }
    return res.sendStatus(200)
  },
)

exports._test = { pickReply, messageText, CODE_RE }
