import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Building2, BadgeCheck, Hourglass, AlertTriangle, RefreshCw } from 'lucide-react'
import { api, errorMessage } from '../lib/api'
import { PLAN_LIMITS } from '../lib/constants'
import { fmtDateTime } from '../lib/format'
import { Field, PageHeader, Stat } from '../components/ui'

/** Paying = active on a paid plan; trial = active trial not yet ended. */
function classify(c, now) {
  if (c.planStatus !== 'active') return 'inactive'
  if (c.plan === 'trial') return c.trialEndsAt && c.trialEndsAt > now ? 'trial' : 'trial_ended'
  return 'paying'
}

/** SMART staff only (custom claim admin=true): client overview, plans, WhatsApp onboarding. */
export default function Admin() {
  const [q, setQ] = useState('')
  const [all, setAll] = useState(null)
  const [plan, setPlan] = useState({ companyId: '', plan: 'business', planStatus: 'active', trialDays: 14 })
  const [wa, setWa] = useState({ companyId: '', phoneNumberId: '', wabaId: '', accessToken: '' })
  const [busy, setBusy] = useState(false)

  const run = async (fn, ok) => {
    setBusy(true)
    try { const r = await fn(); if (ok) toast.success(ok); return r } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  const load = useCallback(() => {
    api.adminFindCompanies({}).then((r) => setAll(r.companies)).catch((e) => { toast.error(errorMessage(e)); setAll([]) })
  }, [])
  useEffect(load, [load])
  const pick = (id) => { setPlan((p) => ({ ...p, companyId: id })); setWa((w) => ({ ...w, companyId: id })) }

  const now = Date.now()
  const stats = useMemo(() => {
    const list = all || []
    const by = (k) => list.filter((c) => classify(c, now) === k).length
    const monthAgo = now - 30 * 86400000
    return {
      total: list.length, paying: by('paying'), trial: by('trial'), ended: by('trial_ended') + by('inactive'),
      newThisMonth: list.filter((c) => c.createdAt && c.createdAt > monthAgo).length,
      byPlan: Object.keys(PLAN_LIMITS).filter((p) => p !== 'trial').map((p) => [PLAN_LIMITS[p].label, list.filter((c) => c.plan === p && c.planStatus === 'active').length]),
    }
  }, [all, now])
  const shown = (all || []).filter((c) => {
    const s = q.toLowerCase().trim()
    return !s || c.name.toLowerCase().includes(s) || c.id === s || c.city.toLowerCase().includes(s)
  })
  const label = { paying: ['Paying', 'badge-success'], trial: ['Trial', 'badge-info'], trial_ended: ['Trial ended', 'badge-warning'], inactive: ['Expired/suspended', 'badge-error'] }

  return (
    <div className="space-y-6">
      <PageHeader title="Platform admin (SMART staff)" subtitle="All client companies. Every action here affects a customer's account."
        actions={<button className="btn-secondary flex items-center gap-1" onClick={load}><RefreshCw size={14} /> Refresh</button>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Client companies" value={all ? stats.total : '…'} sub={`${stats.newThisMonth} new in last 30 days`} icon={Building2} />
        <Stat label="Paying" value={all ? stats.paying : '…'} sub={stats.byPlan.filter(([, n]) => n).map(([l, n]) => `${l} ${n}`).join(' · ') || '—'} icon={BadgeCheck} />
        <Stat label="On free trial" value={all ? stats.trial : '…'} icon={Hourglass} />
        <Stat label="Trial ended / expired" value={all ? stats.ended : '…'} sub="follow up for payment" icon={AlertTriangle} />
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Clients</h2>
          <input className="input-field max-w-xs" placeholder="Search name, city or ID" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-gray-500 border-b"><th className="py-2">Company</th><th>City</th><th>Plan</th><th>Status</th><th>Joined</th><th>Trial ends</th><th /></tr></thead>
            <tbody>
              {shown.map((c) => {
                const [txt, cls] = label[classify(c, now)]
                return (
                  <tr key={c.id} className="border-b border-gray-50">
                    <td className="py-2"><p className="font-medium">{c.name}</p><p className="text-[11px] text-gray-400">{c.id}</p></td>
                    <td>{c.city || '—'}</td>
                    <td>{PLAN_LIMITS[c.plan]?.label || c.plan}</td>
                    <td><span className={cls}>{txt}</span></td>
                    <td className="text-xs">{c.createdAt ? fmtDateTime(c.createdAt) : '—'}</td>
                    <td className="text-xs">{c.plan === 'trial' && c.trialEndsAt ? fmtDateTime(c.trialEndsAt) : '—'}</td>
                    <td><button className="text-xs text-primary-700" onClick={() => pick(c.id)}>Select</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {all && shown.length === 0 && <p className="text-sm text-gray-500 py-4">No companies.</p>}
        </div>
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold">Set plan (after payment)</h2>
        <div className="grid sm:grid-cols-4 gap-3">
          <Field label="Company ID"><input className="input-field" value={plan.companyId} onChange={(e) => setPlan({ ...plan, companyId: e.target.value })} /></Field>
          <Field label="Plan"><select className="input-field" value={plan.plan} onChange={(e) => setPlan({ ...plan, plan: e.target.value })}>{Object.entries(PLAN_LIMITS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
          <Field label="Status"><select className="input-field" value={plan.planStatus} onChange={(e) => setPlan({ ...plan, planStatus: e.target.value })}><option>active</option><option>expired</option><option>suspended</option></select></Field>
          {plan.plan === 'trial' && <Field label="Trial days from today"><input className="input-field" type="number" value={plan.trialDays} onChange={(e) => setPlan({ ...plan, trialDays: e.target.value })} /></Field>}
        </div>
        <button className="btn-primary" disabled={busy || !plan.companyId} onClick={() => run(() => api.adminSetPlan(plan), 'Plan updated.').then(load)}>Update plan</button>
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold">Connect WhatsApp Cloud API number</h2>
        <p className="text-sm text-gray-500">Use the customer&apos;s phone number ID, WhatsApp Business Account ID, and a permanent system-user token from their Meta Business settings. The token is encrypted and never shown again.</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Company ID"><input className="input-field" value={wa.companyId} onChange={(e) => setWa({ ...wa, companyId: e.target.value })} /></Field>
          <Field label="Phone number ID"><input className="input-field" value={wa.phoneNumberId} onChange={(e) => setWa({ ...wa, phoneNumberId: e.target.value })} /></Field>
          <Field label="WhatsApp Business Account ID"><input className="input-field" value={wa.wabaId} onChange={(e) => setWa({ ...wa, wabaId: e.target.value })} /></Field>
          <Field label="System-user access token"><input className="input-field" type="password" autoComplete="off" value={wa.accessToken} onChange={(e) => setWa({ ...wa, accessToken: e.target.value })} /></Field>
        </div>
        <button className="btn-primary" disabled={busy || !wa.companyId} onClick={async () => {
          const r = await run(() => api.adminConnectWhatsApp(wa))
          if (r) { toast.success(`Connected ${r.name} (${r.phone})`); setWa({ ...wa, accessToken: '' }) }
        }}>Connect WhatsApp</button>
      </div>
    </div>
  )
}
