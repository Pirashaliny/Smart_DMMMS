import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FileText, Clock, CheckCircle2, PlusCircle, XCircle as FailIcon,
  MousePointerClick, MessageCircle,
} from 'lucide-react'
import { useAuth }    from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { getPosts, getSocialAccounts, getClickStats } from '../firebase/firestore'
import LoadingSpinner from '../components/LoadingSpinner'
import { format } from 'date-fns'

export default function Dashboard() {
  const { profile } = useAuth()
  const { company, loading: companyLoading } = useCompany()
  const navigate = useNavigate()

  const [posts, setPosts]           = useState([])
  const [accounts, setAccounts]     = useState([])
  const [clicks, setClicks]         = useState({ byPost: {}, total: 0 })
  const [dataLoading, setDataLoading] = useState(false)

  useEffect(() => {
    if (!company?.id) return
    setDataLoading(true)
    Promise.allSettled([
      getPosts(company.id).then((snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      getSocialAccounts(company.id).then((snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      getClickStats(company.id),
    ]).then(([postsRes, accountsRes, clicksRes]) => {
      setPosts(postsRes.status === 'fulfilled' ? postsRes.value : [])
      setAccounts(accountsRes.status === 'fulfilled' ? accountsRes.value : [])
      setClicks(clicksRes.status === 'fulfilled' ? clicksRes.value : { byPost: {}, total: 0 })
    }).finally(() => setDataLoading(false))
  }, [company?.id])

  // Redirect to main dashboard if no company
  useEffect(() => {
    if (!companyLoading && profile && !profile.companyId) {
      navigate('/')
    }
  }, [companyLoading, profile, navigate])

  if (companyLoading) return <LoadingSpinner />

  const total     = posts.length
  const scheduled = posts.filter((p) => ['scheduled', 'pending', 'draft'].includes(p.status)).length
  const published = posts.filter((p) => p.status === 'published').length
  const failed    = posts.filter((p) => p.status === 'failed').length
  const upcoming  = posts
    .filter((p) => ['scheduled', 'pending'].includes(p.status) && p.scheduledAt)
    .sort((a, b) => (a.scheduledAt?.seconds || 0) - (b.scheduledAt?.seconds || 0))
    .slice(0, 5)

  // Per-post click counts, keyed by post id
  const clicksFor = (post) => clicks.byPost[post.id] || 0
  const topByClicks = [...posts]
    .filter((p) => p.trackingCode)
    .sort((a, b) => clicksFor(b) - clicksFor(a))
    .slice(0, 5)

  const stats = [
    { label: 'Total Posts',  value: total,     icon: FileText,        color: 'text-blue-600',    bg: 'bg-blue-50' },
    { label: 'Scheduled',    value: scheduled,  icon: Clock,          color: 'text-yellow-600',  bg: 'bg-yellow-50' },
    { label: 'Published',     value: published,  icon: CheckCircle2,   color: 'text-green-600',   bg: 'bg-green-50' },
    { label: 'Failed',        value: failed,     icon: FailIcon,       color: 'text-red-600',     bg: 'bg-red-50' },
    { label: 'Link Clicks',   value: clicks.total, icon: MousePointerClick, color: 'text-[#25D366]', bg: 'bg-green-50' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">{company?.name}</p>
        </div>
        <Link to="/posts/create" className="btn-primary flex items-center gap-2">
          <PlusCircle size={16} /> Create New Post
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <div className={`h-9 w-9 rounded-lg ${s.bg} flex items-center justify-center mb-2`}>
              <s.icon size={18} className={s.color} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{s.value}</p>
            <p className="text-xs text-gray-500">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Upcoming posts */}
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-3">Upcoming scheduled posts</h2>
          {upcoming.length === 0 ? (
            <p className="text-sm text-gray-400">No scheduled posts.</p>
          ) : (
            <ul className="space-y-3">
              {upcoming.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-800 line-clamp-1">
                      {p.caption || '(no caption)'}
                    </p>
                    <p className="text-xs text-gray-400">
                      {p.scheduledAt ? format(new Date(p.scheduledAt.seconds * 1000), 'd MMM, h:mm a') : '—'}
                      {' · '}{(p.platforms || []).join(', ')}
                    </p>
                  </div>
                  <span className="badge badge-info shrink-0">Scheduled</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* WhatsApp performance */}
        <div className="card p-5">
          <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <MessageCircle size={16} className="text-[#25D366]" /> Order on WhatsApp — per post
          </h2>
          {topByClicks.length === 0 ? (
            <p className="text-sm text-gray-400">
              Create a post with the WhatsApp order link to see clicks here.
            </p>
          ) : (
            <ul className="space-y-3">
              {topByClicks.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-800 line-clamp-1">
                      {p.caption || '(no caption)'}
                    </p>
                    <p className="text-xs text-gray-400">#{p.trackingCode}</p>
                  </div>
                  <span className="flex items-center gap-1 shrink-0 text-[#128C7E] font-semibold">
                    <MousePointerClick size={14} /> {clicksFor(p)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Connected platforms */}
      <div className="card p-5">
        <h2 className="font-semibold text-gray-800 mb-3">Connected platforms</h2>
        {accounts.length === 0 ? (
          <p className="text-sm text-gray-400">
            No platforms connected. <Link to="/connect" className="text-primary-600 underline">Connect now</Link>.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {accounts.map((a) => (
              <span key={a.id} className={`badge ${a.status === 'connected' ? 'badge-success' : 'badge-gray'} capitalize`}>
                {a.platform}{a.pageName ? ` · ${a.pageName}` : ''}
              </span>
            ))}
          </div>
        )}
      </div>

      {dataLoading && <LoadingSpinner />}
    </div>
  )
}
