import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore'
import toast from 'react-hot-toast'
import { Sparkles, Wand2, Send, Clock, Save } from 'lucide-react'
import { auth, db } from '../lib/firebase'
import { api, errorMessage } from '../lib/api'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery } from '../lib/hooks'
import { GOALS, LANGUAGES, VOICES, PLATFORM } from '../lib/constants'
import { newTrackingCode } from '../lib/format'
import MediaUploader from '../components/MediaUploader'
import { Field, PageHeader, Spinner, EmptyState } from '../components/ui'

const EMPTY = { caption: '', hashtags: [], mediaUrls: [], mediaPaths: [], mediaType: null, channelIds: [], waLinkEnabled: true, trackingCode: '' }

function AiPanel({ company, companyId, onPick }) {
  const [brief, setBrief] = useState('')
  const [language, setLanguage] = useState(company.languages?.[0] || 'en')
  const [goal, setGoal] = useState('sell')
  const [tone, setTone] = useState(company.brandVoice || 'friendly')
  const [busy, setBusy] = useState(false)
  const [options, setOptions] = useState([])
  const [usage, setUsage] = useState(null)

  const generate = async () => {
    if (!brief.trim()) return toast.error('Tell the AI what the post is about.')
    setBusy(true)
    try {
      const res = await api.generateCaption({ companyId, brief, language, goal, tone, withWhatsApp: !!company.whatsappNumber })
      setOptions(res.options)
      setUsage(res.usage)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card bg-gradient-to-br from-primary-50 to-white border-primary-100">
      <div className="flex items-center gap-2 mb-3"><Sparkles size={16} className="text-primary-600" /><h2 className="font-semibold">AI write</h2></div>
      <div className="space-y-3">
        <Field label="What is this post about?" hint="e.g. New Deepavali sarees arrived, 10% off until Sunday, free delivery in Jaffna">
          <textarea className="input-field" rows={3} maxLength={1500} value={brief} onChange={(e) => setBrief(e.target.value)} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Language"><select className="input-field" value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></Field>
          <Field label="Goal"><select className="input-field" value={goal} onChange={(e) => setGoal(e.target.value)}>{GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select></Field>
          <Field label="Tone"><select className="input-field" value={tone} onChange={(e) => setTone(e.target.value)}>{VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></Field>
        </div>
        <button type="button" className="btn-primary w-full flex items-center justify-center gap-2" onClick={generate} disabled={busy}>
          <Wand2 size={16} /> {busy ? 'Writing 3 options…' : 'Write 3 options'}
        </button>
        {usage && <p className="text-xs text-gray-500 text-center">{usage.used} / {usage.limit} AI generations used this month</p>}
      </div>
      {options.length > 0 && (
        <div className="mt-4 space-y-3">
          {options.map((o, i) => (
            <button type="button" key={i} onClick={() => onPick(o)} className="w-full text-left rounded-lg border border-gray-200 bg-white p-3 hover:border-primary-400">
              <p className="text-sm whitespace-pre-wrap">{o.caption}</p>
              <p className="text-xs text-primary-700 mt-2">{o.hashtags.join(' ')}</p>
              <p className="text-xs text-gray-400 mt-1">Click to use this</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Composer() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { company, companyId, canEdit } = useCompany()
  const channels = useLiveQuery(collection(db, 'companies', companyId, 'channels'), companyId)
  const [post, setPost] = useState(id ? null : { ...EMPTY, trackingCode: newTrackingCode() })
  const [postId, setPostId] = useState(id || null)
  const [mode, setMode] = useState('now')
  const [when, setWhen] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) return
    getDoc(doc(db, 'companies', companyId, 'posts', id)).then((s) => {
      if (!s.exists()) { toast.error('Post not found.'); navigate('/posts'); return }
      if (s.data().status !== 'draft') { toast.error('Only drafts can be edited. Cancel the schedule first.'); navigate('/posts'); return }
      setPost({ ...EMPTY, ...s.data() })
    })
  }, [id, companyId, navigate])

  const publishable = useMemo(() => channels.data.filter((c) => ['facebook', 'instagram'].includes(c.platform) && c.status === 'connected'), [channels.data])

  if (!canEdit) return <EmptyState title="View only" text="Your role can't create posts. Ask an admin for editor access." />
  if (!post || channels.loading) return <Spinner />

  const set = (patch) => setPost((p) => ({ ...p, ...patch }))
  const toggleChannel = (cid) => set({ channelIds: post.channelIds.includes(cid) ? post.channelIds.filter((x) => x !== cid) : [...post.channelIds, cid] })
  const hasIg = post.channelIds.some((cid) => publishable.find((c) => c.id === cid)?.platform === 'instagram')
  const waLink = company.whatsappNumber && post.waLinkEnabled
    ? `https://wa.me/${company.whatsappNumber}?text=${encodeURIComponent(`Hi! I'm interested in this offer #${post.trackingCode}`)}` : null

  const saveDraft = async () => {
    const data = {
      caption: post.caption, hashtags: post.hashtags, mediaUrls: post.mediaUrls, mediaPaths: post.mediaPaths,
      mediaType: post.mediaType, channelIds: post.channelIds, waLinkEnabled: post.waLinkEnabled, updatedAt: serverTimestamp(),
    }
    if (postId) {
      await updateDoc(doc(db, 'companies', companyId, 'posts', postId), data)
      return postId
    }
    const ref = await addDoc(collection(db, 'companies', companyId, 'posts'), {
      ...data, trackingCode: post.trackingCode, status: 'draft', createdBy: auth.currentUser.uid, createdAt: serverTimestamp(),
    })
    setPostId(ref.id)
    return ref.id
  }

  const submit = async (action) => {
    if (action !== 'draft') {
      if (!post.channelIds.length) return toast.error('Choose where to post.')
      if (hasIg && !post.mediaUrls.length) return toast.error('Instagram needs an image or video.')
      if (action === 'schedule' && !when) return toast.error('Pick a date and time.')
    }
    setBusy(true)
    try {
      const pid = await saveDraft()
      if (action === 'draft') {
        toast.success('Draft saved.')
      } else {
        const res = await api.schedulePost({ companyId, postId: pid, mode: action, scheduledAt: action === 'schedule' ? new Date(when).toISOString() : null })
        if (res.status === 'published') toast.success('Published!')
        else if (res.status === 'scheduled') toast.success('Scheduled!')
        else if (res.status === 'failed') toast.error('Publishing failed. See the post for details.')
        else toast('Publishing… check Posts for the result.')
      }
      navigate('/posts')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader title={id ? 'Edit draft' : 'Create post'} subtitle="Write once, post to Facebook and Instagram, and collect orders on WhatsApp." />
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-6">
          <div className="card space-y-4">
            <Field label="Caption">
              <textarea className="input-field" rows={8} maxLength={2100} value={post.caption} onChange={(e) => set({ caption: e.target.value })} placeholder="Write here, or use AI write →" />
            </Field>
            <Field label="Hashtags" hint="Separate with spaces">
              <input className="input-field" value={post.hashtags.join(' ')} onChange={(e) => set({ hashtags: e.target.value.split(/\s+/).filter(Boolean).map((h) => (h.startsWith('#') ? h : `#${h}`)) })} />
            </Field>
            <Field label="Photos / video"><MediaUploader companyId={companyId} value={post} onChange={set} /></Field>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={post.waLinkEnabled} onChange={(e) => set({ waLinkEnabled: e.target.checked })} disabled={!company.whatsappNumber} />
              <span>
                Add <b>“Order on WhatsApp”</b> link with tracking code <b>#{post.trackingCode}</b>
                {!company.whatsappNumber && <span className="block text-xs text-amber-700">Add your WhatsApp number in Settings to enable.</span>}
                {waLink && <span className="block text-xs text-gray-400 break-all">{waLink}</span>}
              </span>
            </label>
          </div>

          <div className="card space-y-4">
            <h2 className="font-semibold">Where to post</h2>
            {publishable.length === 0 ? (
              <p className="text-sm text-gray-500">No Facebook Page or Instagram account connected. <Link to="/channels" className="text-primary-700 underline">Connect now</Link></p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {publishable.map((c) => (
                  <button type="button" key={c.id} onClick={() => toggleChannel(c.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${post.channelIds.includes(c.id) ? 'border-primary-600 bg-primary-50' : 'border-gray-200'}`}>
                    <span className="h-2 w-2 rounded-full" style={{ background: PLATFORM[c.platform].color }} />{c.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="radio" checked={mode === 'now'} onChange={() => setMode('now')} /> Publish now</label>
              <label className="flex items-center gap-2"><input type="radio" checked={mode === 'schedule'} onChange={() => setMode('schedule')} /> Schedule</label>
            </div>
            {mode === 'schedule' && (
              <Field label="Date & time (Sri Lanka time)">
                <input type="datetime-local" className="input-field max-w-xs" value={when} onChange={(e) => setWhen(e.target.value)} />
              </Field>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              <button className="btn-primary flex items-center gap-2" disabled={busy} onClick={() => submit(mode)}>
                {mode === 'now' ? <><Send size={15} /> Publish now</> : <><Clock size={15} /> Schedule</>}
              </button>
              <button className="btn-secondary flex items-center gap-2" disabled={busy} onClick={() => submit('draft')}><Save size={15} /> Save draft</button>
            </div>
          </div>
        </div>
        <div className="lg:col-span-2">
          <AiPanel company={company} companyId={companyId} onPick={(o) => set({ caption: o.caption, hashtags: o.hashtags })} />
        </div>
      </div>
    </div>
  )
}
