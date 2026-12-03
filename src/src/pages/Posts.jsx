import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, deleteDoc, doc, limit, orderBy, query } from 'firebase/firestore'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import toast from 'react-hot-toast'
import { CalendarDays, List, ChevronLeft, ChevronRight, FileText, ExternalLink } from 'lucide-react'
import { db } from '../lib/firebase'
import { api, errorMessage } from '../lib/api'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery } from '../lib/hooks'
import { fmtDateTime, toDate } from '../lib/format'
import { POST_STATUS, PLATFORM } from '../lib/constants'
import { EmptyState, PageHeader, PostBadge, Spinner } from '../components/ui'

function PostCard({ post, channels, companyId, canEdit }) {
  const [busy, setBusy] = useState(false)
  const run = async (fn, ok) => {
    setBusy(true)
    try { await fn(); if (ok) toast.success(ok) } catch (e) { toast.error(errorMessage(e)) } finally { setBusy(false) }
  }
  return (
    <div className="card p-4">
      <div className="flex gap-4">
        {post.mediaUrls?.[0] && post.mediaType !== 'video' && <img src={post.mediaUrls[0]} alt="" className="h-20 w-20 rounded-lg object-cover flex-shrink-0" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <PostBadge status={post.status} />
            <span className="text-xs text-gray-400">#{post.trackingCode}</span>
            <span className="text-xs text-gray-400">{post.status === 'scheduled' ? `for ${fmtDateTime(post.scheduledAt)}` : fmtDateTime(post.publishedAt || post.createdAt)}</span>
          </div>
          <p className="text-sm mt-2 line-clamp-3 whitespace-pre-wrap">{post.caption || '(no caption)'}</p>
          <div className="mt-2 space-y-1">
            {(post.channelIds || []).map((cid) => {
              const ch = channels.find((c) => c.id === cid)
              const r = post.results?.[cid]
              return (
                <div key={cid} className="flex items-center gap-2 text-xs">
                  <span className="h-2 w-2 rounded-full" style={{ background: PLATFORM[ch?.platform]?.color || '#999' }} />
                  <span className="text-gray-600">{ch?.name || cid}</span>
                  {r && <span className={POST_STATUS[r.status]?.cls}>{POST_STATUS[r.status]?.label || r.status}</span>}
                  {r?.url && <a href={r.url} target="_blank" rel="noreferrer" className="text-primary-700 inline-flex items-center gap-0.5">View <ExternalLink size={11} /></a>}
                  {r?.error && <span className="text-red-600">{r.error}</span>}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      {canEdit && (
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
          {post.status === 'draft' && <Link to={`/posts/${post.id}`} className="btn-secondary text-xs py-1">Edit</Link>}
          {post.status === 'scheduled' && <button disabled={busy} className="btn-secondary text-xs py-1" onClick={() => run(() => api.cancelPost({ companyId, postId: post.id }), 'Moved back to drafts.')}>Cancel schedule</button>}
          {['failed', 'partially_published'].includes(post.status) && <button disabled={busy} className="btn-primary text-xs py-1" onClick={() => run(() => api.retryPost({ companyId, postId: post.id }), 'Retried.')}>Retry failed</button>}
          {!['scheduled', 'publishing'].includes(post.status) && (
            <button disabled={busy} className="text-xs text-red-600 px-2" onClick={() => confirm('Delete this post from SMARTMARK? (It stays on Facebook/Instagram.)') && run(() => deleteDoc(doc(db, 'companies', companyId, 'posts', post.id)), 'Deleted.')}>Delete</button>
          )}
        </div>
      )}
    </div>
  )
}

function Calendar({ posts }) {
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const days = eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) })
  const dated = posts.map((p) => ({ ...p, when: toDate(p.scheduledAt) || toDate(p.publishedAt) })).filter((p) => p.when)
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-4">
        <button className="p-1" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
        <h2 className="font-semibold">{format(month, 'MMMM yyyy')}</h2>
        <button className="p-1" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 text-xs text-gray-500 mb-1">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="px-1">{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-px bg-gray-100 rounded-lg overflow-hidden">
        {days.map((d) => (
          <div key={d.toISOString()} className={`bg-white min-h-[84px] p-1 ${isSameMonth(d, month) ? '' : 'opacity-40'}`}>
            <p className={`text-xs ${isSameDay(d, new Date()) ? 'font-bold text-primary-700' : 'text-gray-500'}`}>{format(d, 'd')}</p>
            {dated.filter((p) => isSameDay(p.when, d)).slice(0, 3).map((p) => (
              <div key={p.id} className={`mt-1 truncate rounded px-1 text-[11px] ${POST_STATUS[p.status]?.cls}`}>{format(p.when, 'h:mma')} {p.caption}</div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Posts() {
  const { companyId, canEdit } = useCompany()
  const [view, setView] = useState('list')
  const [filter, setFilter] = useState('all')
  const posts = useLiveQuery(query(collection(db, 'companies', companyId, 'posts'), orderBy('createdAt', 'desc'), limit(300)), companyId)
  const channels = useLiveQuery(collection(db, 'companies', companyId, 'channels'), companyId)
  const shown = useMemo(() => (filter === 'all' ? posts.data : posts.data.filter((p) => p.status === filter)), [posts.data, filter])

  if (posts.loading) return <Spinner />
  return (
    <div>
      <PageHeader title="Posts & calendar" actions={<>
        <button className={`btn-secondary px-3 ${view === 'list' ? 'ring-1 ring-primary-500' : ''}`} onClick={() => setView('list')} aria-label="List"><List size={16} /></button>
        <button className={`btn-secondary px-3 ${view === 'calendar' ? 'ring-1 ring-primary-500' : ''}`} onClick={() => setView('calendar')} aria-label="Calendar"><CalendarDays size={16} /></button>
        <Link to="/posts/new" className="btn-primary">Create post</Link>
      </>} />
      {posts.data.length === 0 ? (
        <EmptyState icon={FileText} title="No posts yet" text="Create your first post. The AI can write it for you." action={<Link to="/posts/new" className="btn-primary">Create post</Link>} />
      ) : view === 'calendar' ? <Calendar posts={posts.data} /> : (
        <>
          <div className="flex flex-wrap gap-2 mb-4">
            {['all', 'draft', 'scheduled', 'published', 'failed'].map((f) => (
              <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1 rounded-full text-sm border ${filter === f ? 'bg-gray-900 text-white border-gray-900' : 'bg-white border-gray-200'}`}>
                {f === 'all' ? 'All' : POST_STATUS[f].label}
              </button>
            ))}
          </div>
          <div className="space-y-3">{shown.map((p) => <PostCard key={p.id} post={p} channels={channels.data} companyId={companyId} canEdit={canEdit} />)}</div>
        </>
      )}
    </div>
  )
}
