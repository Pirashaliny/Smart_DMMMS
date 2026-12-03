import { useMemo, useState } from 'react'
import { collection, doc, limit, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { MessageCircle, X, Phone } from 'lucide-react'
import { db } from '../lib/firebase'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery } from '../lib/hooks'
import { fmtAgo, fmtDateTime, lkr } from '../lib/format'
import { LEAD_STATUS } from '../lib/constants'
import { EmptyState, LeadBadge, PageHeader, Spinner } from '../components/ui'

function LeadDrawer({ lead, companyId, canEdit, posts, onClose }) {
  const [value, setValue] = useState(lead.value || '')
  const [note, setNote] = useState(lead.note || '')
  const messages = useLiveQuery(query(collection(db, 'companies', companyId, 'leads', lead.id, 'messages'), orderBy('at', 'asc'), limit(200)), lead.id)
  const source = posts.find((p) => p.id === lead.sourcePostId)

  const save = async (patch) => {
    try {
      await updateDoc(doc(db, 'companies', companyId, 'leads', lead.id), { ...patch, updatedAt: serverTimestamp() })
      toast.success('Saved.')
    } catch (e) {
      toast.error(e.message)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <div className="w-full max-w-md h-full bg-white shadow-xl flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <p className="font-semibold">{lead.name || lead.phone}</p>
            <a href={`https://wa.me/${lead.phone}`} target="_blank" rel="noreferrer" className="text-sm text-green-700 inline-flex items-center gap-1"><Phone size={13} /> +{lead.phone} · Open in WhatsApp</a>
          </div>
          <button onClick={onClose}><X size={18} /></button>
        </div>
        <div className="p-4 space-y-3 border-b">
          <p className="text-xs text-gray-500">From: {source ? <>post <b>#{lead.sourceCode}</b>: “{source.caption?.slice(0, 60)}…”</> : 'unknown (no post code)'}</p>
          {canEdit && (
            <>
              <div className="flex flex-wrap gap-2">
                {Object.entries(LEAD_STATUS).map(([k, s]) => (
                  <button key={k} onClick={() => save({ status: k, value: Number(value) || 0, unread: false })} className={`px-3 py-1 rounded-full text-sm border ${lead.status === k ? 'bg-gray-900 text-white' : 'bg-white border-gray-200'}`}>{s.label}</button>
                ))}
              </div>
              <div className="flex gap-2">
                <input className="input-field" type="number" min="0" placeholder="Order value (LKR)" value={value} onChange={(e) => setValue(e.target.value)} />
                <button className="btn-primary whitespace-nowrap" onClick={() => save({ status: 'won', value: Math.max(0, Number(value) || 0), unread: false })}>Mark won</button>
              </div>
              <div className="flex gap-2">
                <input className="input-field" placeholder="Note (e.g. size M, deliver Friday)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
                <button className="btn-secondary" onClick={() => save({ note, status: lead.status, value: Number(lead.value) || 0 })}>Save</button>
              </div>
            </>
          )}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-[#efeae2]">
          {messages.data.map((m) => (
            <div key={m.id} className={`max-w-[80%] rounded-lg px-3 py-2 text-sm shadow-sm ${m.direction === 'out' ? 'ml-auto bg-[#d9fdd3]' : 'bg-white'}`}>
              <p className="whitespace-pre-wrap">{m.text}</p>
              <p className="text-[10px] text-gray-400 mt-1 text-right">{m.auto ? `auto-reply · ` : ''}{fmtDateTime(m.at)}</p>
            </div>
          ))}
        </div>
        <p className="p-3 text-xs text-gray-500 border-t">Reply from your WhatsApp app. In-app replies are coming soon.</p>
      </div>
    </div>
  )
}

export default function Leads() {
  const { companyId, canEdit } = useCompany()
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(null)
  const leads = useLiveQuery(query(collection(db, 'companies', companyId, 'leads'), orderBy('lastMessageAt', 'desc'), limit(500)), companyId)
  const posts = useLiveQuery(query(collection(db, 'companies', companyId, 'posts'), orderBy('createdAt', 'desc'), limit(300)), companyId)
  const shown = useMemo(() => (filter === 'all' ? leads.data : leads.data.filter((l) => l.status === filter)), [leads.data, filter])
  const current = open && leads.data.find((l) => l.id === open)

  if (leads.loading) return <Spinner />
  const won = leads.data.filter((l) => l.status === 'won')
  return (
    <div>
      <PageHeader title="WhatsApp leads" subtitle={`${leads.data.length} inquiries · ${won.length} won · ${lkr(won.reduce((s, l) => s + Number(l.value || 0), 0))}`} />
      {leads.data.length === 0 ? (
        <EmptyState icon={MessageCircle} title="No inquiries yet" text="When customers message your WhatsApp number (for example from the Order on WhatsApp link in your posts), they appear here automatically." />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-4">
            {['all', ...Object.keys(LEAD_STATUS)].map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1 rounded-full text-sm border ${filter === f ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200'}`}>
                {f === 'all' ? 'All' : LEAD_STATUS[f].label} ({f === 'all' ? leads.data.length : leads.data.filter((l) => l.status === f).length})
              </button>
            ))}
          </div>
          <div className="card p-0 divide-y divide-gray-100">
            {shown.map((l) => (
              <button key={l.id} onClick={() => setOpen(l.id)} className="w-full text-left flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                <div className="h-9 w-9 rounded-full bg-green-100 text-green-700 flex items-center justify-center font-semibold text-sm">{(l.name || '#').slice(0, 1).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${l.unread ? 'font-semibold' : ''}`}>{l.name || `+${l.phone}`} {l.sourceCode && <span className="text-xs text-primary-700 ml-1">#{l.sourceCode}</span>}</p>
                  <p className="text-xs text-gray-500 truncate">{l.lastMessage}</p>
                </div>
                <div className="text-right">
                  <LeadBadge status={l.status} />
                  <p className="text-[11px] text-gray-400 mt-1">{l.status === 'won' ? lkr(l.value) : fmtAgo(l.lastMessageAt)}</p>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
      {current && <LeadDrawer lead={current} companyId={companyId} canEdit={canEdit} posts={posts.data} onClose={() => setOpen(null)} />}
    </div>
  )
}
