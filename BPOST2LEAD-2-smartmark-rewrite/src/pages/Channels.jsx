import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { collection } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { Facebook, Instagram, MessageCircle, RefreshCw, Unplug } from 'lucide-react'
import { db } from '../lib/firebase'
import { api, errorMessage } from '../lib/api'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery } from '../lib/hooks'
import { PageHeader, PlatformDot, Spinner } from '../components/ui'

const STATUS = {
  connected: <span className="badge-success">Connected</span>,
  needs_reauth: <span className="badge-error">Reconnect needed</span>,
  disconnected: <span className="badge-gray">Disconnected</span>,
}

/** Shown after returning from Facebook: pick which Pages / IG accounts to connect. */
function MetaPicker({ companyId, sessionId, onDone }) {
  const [pages, setPages] = useState(null)
  const [pageIds, setPageIds] = useState([])
  const [igIds, setIgIds] = useState([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.listMetaAssets({ companyId, sessionId })
      .then((r) => {
        setPages(r.pages)
        setPageIds(r.pages.map((p) => p.id))
        setIgIds(r.pages.filter((p) => p.instagram).map((p) => p.instagram.id))
      })
      .catch((e) => { toast.error(errorMessage(e)); onDone() })
  }, [companyId, sessionId, onDone])

  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])
  const connect = async () => {
    setBusy(true)
    try {
      const r = await api.connectMetaAssets({ companyId, sessionId, pageIds, instagramIds: igIds })
      toast.success(`Connected ${r.connected.length} account(s).`)
      onDone()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (!pages) return <Spinner label="Loading your Pages…" />
  return (
    <div className="card mb-6 border-primary-200">
      <h2 className="font-semibold mb-1">Choose what to connect</h2>
      <p className="text-sm text-gray-500 mb-4">Instagram accounts must be Professional accounts linked to the Facebook Page.</p>
      {pages.length === 0 && <p className="text-sm text-red-700">No Pages found. Make sure you are an admin of the Facebook Page and allowed all permissions.</p>}
      <div className="space-y-2">
        {pages.map((p) => (
          <div key={p.id} className="rounded-lg border border-gray-200 p-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pageIds.includes(p.id)} onChange={() => toggle(pageIds, setPageIds, p.id)} /><Facebook size={15} className="text-[#1877F2]" /> {p.name}</label>
            {p.instagram && (
              <label className="flex items-center gap-2 text-sm mt-2 ml-6"><input type="checkbox" checked={igIds.includes(p.instagram.id)} onChange={() => toggle(igIds, setIgIds, p.instagram.id)} /><Instagram size={15} className="text-[#E1306C]" /> @{p.instagram.username}</label>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-4">
        <button className="btn-primary" onClick={connect} disabled={busy || (!pageIds.length && !igIds.length)}>{busy ? 'Connecting…' : 'Connect selected'}</button>
        <button className="btn-secondary" onClick={onDone}>Cancel</button>
      </div>
    </div>
  )
}

export default function Channels() {
  const { companyId, canAdmin } = useCompany()
  const [params, setParams] = useSearchParams()
  const channels = useLiveQuery(collection(db, 'companies', companyId, 'channels'), companyId)
  const [busy, setBusy] = useState(false)
  const sessionId = params.get('metaSession')

  useEffect(() => {
    if (params.get('metaError')) {
      toast.error(params.get('metaError'))
      setParams({}, { replace: true })
    }
  }, [params, setParams])

  const connectMeta = async () => {
    setBusy(true)
    try {
      const { url } = await api.metaAuthUrl({ companyId })
      window.location.href = url
    } catch (e) {
      toast.error(errorMessage(e))
      setBusy(false)
    }
  }
  const disconnect = async (ch) => {
    if (!confirm(`Disconnect ${ch.name}? Scheduled posts to it will fail.`)) return
    try { await api.disconnectChannel({ companyId, channelId: ch.id }); toast.success('Disconnected.') } catch (e) { toast.error(errorMessage(e)) }
  }

  if (channels.loading) return <Spinner />
  const list = [...channels.data].sort((a, b) => (a.status === 'disconnected') - (b.status === 'disconnected'))
  const hasWa = channels.data.some((c) => c.platform === 'whatsapp' && c.status === 'connected')

  return (
    <div>
      <PageHeader title="Channels" subtitle="Connect where you post and where customers message you." />
      {sessionId && canAdmin && <MetaPicker companyId={companyId} sessionId={sessionId} onDone={() => setParams({}, { replace: true })} />}

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <div className="card">
          <div className="flex items-center gap-2 mb-2"><Facebook className="text-[#1877F2]" size={20} /><Instagram className="text-[#E1306C]" size={20} /><h2 className="font-semibold">Facebook & Instagram</h2></div>
          <p className="text-sm text-gray-500 mb-4">Log in with Facebook and choose your Pages and linked Instagram Professional accounts.</p>
          {canAdmin ? <button className="btn-primary" onClick={connectMeta} disabled={busy}>{busy ? 'Opening Facebook…' : 'Connect with Facebook'}</button>
            : <p className="text-xs text-gray-400">Only owners/admins can connect accounts.</p>}
        </div>
        <div className="card">
          <div className="flex items-center gap-2 mb-2"><MessageCircle className="text-[#25D366]" size={20} /><h2 className="font-semibold">WhatsApp Business</h2></div>
          <p className="text-sm text-gray-500 mb-4">
            {hasWa ? 'Connected. Inquiries appear in WhatsApp leads, and auto-replies are active.'
              : 'Our team connects your WhatsApp Business number (Cloud API) during onboarding. Contact SMARTMARK support to set it up.'}
          </p>
        </div>
      </div>

      <div className="card p-0 divide-y divide-gray-100">
        {list.length === 0 && <p className="p-4 text-sm text-gray-500">No accounts connected yet.</p>}
        {list.map((c) => (
          <div key={c.id} className="flex items-center gap-3 px-4 py-3">
            {c.pictureUrl ? <img src={c.pictureUrl} alt="" className="h-9 w-9 rounded-full" /> : <div className="h-9 w-9 rounded-full bg-gray-100" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{c.name}</p>
              <PlatformDot platform={c.platform} />
              {c.lastError && c.status !== 'connected' && <p className="text-xs text-red-600 mt-0.5">{c.lastError}</p>}
            </div>
            {STATUS[c.status]}
            {canAdmin && c.status === 'needs_reauth' && c.platform !== 'whatsapp' && <button className="btn-secondary text-xs py-1 flex items-center gap-1" onClick={connectMeta}><RefreshCw size={12} /> Reconnect</button>}
            {canAdmin && c.status !== 'disconnected' && <button onClick={() => disconnect(c)} aria-label="Disconnect"><Unplug size={16} className="text-gray-400 hover:text-red-600" /></button>}
          </div>
        ))}
      </div>
    </div>
  )
}
