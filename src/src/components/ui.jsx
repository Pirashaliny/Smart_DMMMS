import { Loader2 } from 'lucide-react'
import { POST_STATUS, LEAD_STATUS, PLATFORM } from '../lib/constants'

export function Spinner({ full = false, label }) {
  const el = (
    <div className="flex items-center justify-center gap-2 text-gray-500 text-sm py-10">
      <Loader2 className="animate-spin" size={18} /> {label}
    </div>
  )
  return full ? <div className="min-h-screen flex items-center justify-center">{el}</div> : el
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="card text-center py-12">
      {Icon && <Icon className="mx-auto text-gray-300 mb-3" size={36} />}
      <p className="font-semibold text-gray-800">{title}</p>
      {text && <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function PostBadge({ status }) {
  const s = POST_STATUS[status] || POST_STATUS.draft
  return <span className={s.cls}>{s.label}</span>
}

export function LeadBadge({ status }) {
  const s = LEAD_STATUS[status] || LEAD_STATUS.new
  return <span className={s.cls}>{s.label}</span>
}

export function PlatformDot({ platform }) {
  const p = PLATFORM[platform] || { label: platform, color: '#999' }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-gray-600">
      <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
      {p.label}
    </span>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-gray-700 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-400 mt-1">{hint}</span>}
    </label>
  )
}

export function Stat({ label, value, sub, icon: Icon }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">{label}</p>
        {Icon && <Icon size={16} className="text-gray-400" />}
      </div>
      <p className="text-2xl font-bold text-gray-900 mt-2">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  )
}
