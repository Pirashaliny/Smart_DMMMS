import { useState } from 'react'
import { LANGUAGES, VOICES } from '../lib/constants'
import { Field } from './ui'

const EMPTY_COMPANY = {
  name: '', industry: '', city: '', whatsappNumber: '', languages: ['en'],
  brandVoice: 'friendly', description: '', products: '', audience: '',
}

/** Business profile form, used by onboarding and settings. The AI uses these fields. */
export default function CompanyForm({ initial = EMPTY_COMPANY, submitLabel, onSubmit, disabled = false }) {
  const [form, setForm] = useState({ ...EMPTY_COMPANY, ...initial })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const toggleLang = (id) => setForm({
    ...form,
    languages: form.languages.includes(id) ? form.languages.filter((l) => l !== id) : [...form.languages, id],
  })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await onSubmit(form) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset disabled={disabled} className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Business name *"><input className="input-field" required maxLength={120} value={form.name} onChange={set('name')} /></Field>
          <Field label="Industry" hint="e.g. Clothing, Cakes, Salon, Tuition"><input className="input-field" maxLength={80} value={form.industry} onChange={set('industry')} /></Field>
          <Field label="City / area"><input className="input-field" maxLength={80} value={form.city} onChange={set('city')} /></Field>
          <Field label="WhatsApp business number" hint="With country code, e.g. 94771234567">
            <input className="input-field" inputMode="numeric" value={form.whatsappNumber} onChange={set('whatsappNumber')} />
          </Field>
        </div>

        <Field label="Post languages">
          <div className="flex flex-wrap gap-2 mt-1">
            {LANGUAGES.map((l) => (
              <button type="button" key={l.id} onClick={() => toggleLang(l.id)}
                className={`px-3 py-1.5 rounded-full border text-sm ${form.languages.includes(l.id) ? 'bg-primary-600 text-white border-primary-600' : 'bg-white border-gray-300 text-gray-700'}`}>
                {l.label}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Brand voice">
          <select className="input-field" value={form.brandVoice} onChange={set('brandVoice')}>
            {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
          </select>
        </Field>

        <Field label="About the business" hint="2–3 sentences. What makes you different?">
          <textarea className="input-field" rows={3} maxLength={1000} value={form.description} onChange={set('description')} />
        </Field>
        <Field label="Products & prices" hint="The AI only uses prices you write here. e.g. Saree LKR 4,500–12,000; free delivery in Colombo">
          <textarea className="input-field" rows={3} maxLength={2000} value={form.products} onChange={set('products')} />
        </Field>
        <Field label="Who are your customers?">
          <input className="input-field" maxLength={500} value={form.audience} onChange={set('audience')} />
        </Field>
      </fieldset>
      {!disabled && <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>}
    </form>
  )
}
