import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { Trash2 } from 'lucide-react'
import { db } from '../lib/firebase'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { useLiveDoc, useLiveQuery } from '../lib/hooks'
import { monthKey, toDate, fmtDateTime } from '../lib/format'
import { PLAN_LIMITS } from '../lib/constants'
import CompanyForm from '../components/CompanyForm'
import { Field, PageHeader, Spinner } from '../components/ui'

function Team() {
  const { user } = useAuth()
  const { companyId, canAdmin, company } = useCompany()
  const members = useLiveQuery(collection(db, 'companies', companyId, 'members'), companyId)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('editor')
  const [busy, setBusy] = useState(false)
  const limit = (PLAN_LIMITS[company.plan] || PLAN_LIMITS.trial).members

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await api.addMember({ companyId, email, role }); setEmail(''); toast.success('Member added.') } catch (er) { toast.error(errorMessage(er)) } finally { setBusy(false) }
  }
  if (members.loading) return <Spinner />
  return (
    <div className="card space-y-4">
      <p className="text-sm text-gray-500">{members.data.length} / {limit} members on your plan. Editors can post and handle leads; viewers can only look.</p>
      <div className="divide-y divide-gray-100">
        {members.data.map((m) => (
          <div key={m.id} className="flex items-center justify-between py-2 text-sm">
            <div><p className="font-medium">{m.name || m.email}</p><p className="text-xs text-gray-500">{m.email}</p></div>
            <div className="flex items-center gap-3">
              <span className="badge-gray">{m.role}</span>
              {canAdmin && m.role !== 'owner' && m.uid !== user.uid && (
                <button onClick={() => confirm(`Remove ${m.email}?`) && api.removeMember({ companyId, memberUid: m.uid }).catch((er) => toast.error(errorMessage(er)))} aria-label="Remove"><Trash2 size={15} className="text-gray-400 hover:text-red-600" /></button>
              )}
            </div>
          </div>
        ))}
      </div>
      {canAdmin && (
        <form onSubmit={add} className="flex flex-wrap gap-2 items-end border-t pt-4">
          <Field label="Add by email" hint="They need a SMARTMARK account first"><input className="input-field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Role"><select className="input-field" value={role} onChange={(e) => setRole(e.target.value)}><option value="admin">Admin</option><option value="editor">Editor</option><option value="viewer">Viewer</option></select></Field>
          <button className="btn-primary" disabled={busy}>Add</button>
        </form>
      )}
    </div>
  )
}

function Plan() {
  const { company, companyId } = useCompany()
  const usage = useLiveDoc(doc(db, 'companies', companyId, 'usage', monthKey()), `${companyId}-${monthKey()}`)
  const limits = PLAN_LIMITS[company.plan] || PLAN_LIMITS.trial
  const rows = [
    ['AI generations', usage.data?.aiGenerations || 0, limits.aiGenerations],
    ['Posts scheduled', usage.data?.postsScheduled || 0, limits.posts],
  ]
  return (
    <div className="card space-y-4">
      <div>
        <p className="text-sm text-gray-500">Current plan</p>
        <p className="text-lg font-bold">{limits.label} <span className={company.planStatus === 'active' ? 'badge-success' : 'badge-error'}>{company.planStatus}</span></p>
        {company.plan === 'trial' && <p className="text-sm text-gray-500">Trial ends {fmtDateTime(toDate(company.trialEndsAt))}</p>}
      </div>
      {rows.map(([label, used, max]) => (
        <div key={label}>
          <div className="flex justify-between text-sm"><span>{label} this month</span><span>{used} / {max}</span></div>
          <div className="h-2 bg-gray-100 rounded-full mt-1"><div className="h-2 bg-primary-600 rounded-full" style={{ width: `${Math.min(100, (used / max) * 100)}%` }} /></div>
        </div>
      ))}
      <div className="rounded-lg bg-gray-50 p-4 text-sm">
        <p className="font-semibold mb-2">Plans (LKR / month)</p>
        <ul className="space-y-1 text-gray-600">
          <li>Starter: 3,900 · Business: 7,900 · Agency: 19,900</li>
          <li>Done-for-you (our team runs it): from 35,000</li>
        </ul>
        <p className="mt-3 text-gray-500">To upgrade, contact SMARTMARK on WhatsApp or by email. Online payment is coming soon.</p>
      </div>
    </div>
  )
}

export default function Settings() {
  const { company, companyId, canAdmin } = useCompany()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'company'

  const saveCompany = async (form) => {
    try {
      const whatsappNumber = String(form.whatsappNumber || '').replace(/[^\d]/g, '')
      await updateDoc(doc(db, 'companies', companyId), {
        name: form.name.trim(), industry: form.industry, city: form.city, whatsappNumber,
        languages: form.languages.length ? form.languages : ['en'], brandVoice: form.brandVoice,
        description: form.description, products: form.products, audience: form.audience, updatedAt: serverTimestamp(),
      })
      toast.success('Saved.')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div>
      <PageHeader title="Settings" />
      <div className="flex gap-2 mb-6">
        {[['company', 'Business profile'], ['team', 'Team'], ['plan', 'Plan & usage']].map(([id, label]) => (
          <button key={id} onClick={() => setParams({ tab: id })} className={`px-3 py-1.5 rounded-lg text-sm ${tab === id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200'}`}>{label}</button>
        ))}
      </div>
      {tab === 'company' && <div className="card"><CompanyForm key={companyId} initial={company} submitLabel="Save" onSubmit={saveCompany} disabled={!canAdmin} /></div>}
      {tab === 'team' && <Team />}
      {tab === 'plan' && <Plan />}
    </div>
  )
}
