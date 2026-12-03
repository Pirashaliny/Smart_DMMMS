'use strict'
const express = require('express')
const axios   = require('axios')
const router  = express.Router()

const LANG_MAP = {
  en:       'English',
  ta:       'Tamil (தமிழ்)',
  si:       'Sinhala (සිංහල)',
  tanglish: 'Tanglish (Tamil written in English letters)',
  singlish: 'Singlish (Sinhala written in English letters)',
}

// POST /api/ai/caption
router.post('/caption', async (req, res) => {
  const {
    prompt, language = 'en',
    brandName, brandVoice, products, audience,
  } = req.body

  const GROQ_KEY = process.env.GROQ_API_KEY

  if (!GROQ_KEY) {
    return res.json({
      caption: `✨ ${brandName || 'Our brand'} — ${prompt || 'Check out our latest!'}\n\n📲 Order on WhatsApp now!\n\n#SmallBusiness #SriLanka`,
    })
  }

  const langLabel = LANG_MAP[language] || 'English'

  const systemPrompt = `You are a social media caption writer for Sri Lankan small businesses.
Write in ${langLabel}.
Brand: ${brandName || 'a business'}
Voice/tone: ${brandVoice || 'friendly'}
${products ? `Products/prices: ${products}` : ''}
${audience ? `Target customers: ${audience}` : ''}

Rules:
- Include 3-5 relevant hashtags
- Add appropriate emojis  
- Keep under 300 characters for Instagram
- End with a WhatsApp call to action
- Write naturally for Sri Lankan audience
- Only output the caption, nothing else`

  try {
    const response = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model:       'qwen/qwen3.8-27b',
        max_tokens:  500,
        temperature: 0.9,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: `Write a caption about: ${prompt || 'our latest product/offer'}` },
        ],
      },
      {
        headers: {
          Authorization:  `Bearer ${GROQ_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      },
    )

    const caption = response.data?.choices?.[0]?.message?.content || ''
    res.json({ caption: caption.trim() })
  } catch (err) {
    console.error('[ai/caption]', err.response?.data || err.message)
    res.json({
      caption: `✨ ${brandName || 'Our brand'} — ${prompt || 'Check out our latest!'}\n\n📲 Order on WhatsApp now!\n\n#SmallBusiness #SriLanka`,
    })
  }
})

module.exports = router
