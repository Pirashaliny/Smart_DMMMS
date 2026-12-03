import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  FileText, Clock, CheckCircle2, XCircle,
  PlusCircle, AlertCircle, Share2,
} from 'lucide-react'
import { useAuth }    from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { getPosts }   from '../firebase/firestore'
import { getSocialAccounts } from '../firebase/firestore'
import LoadingSpinner from '../components/LoadingSpinner'
import { format }     from 'date-fns'

export default function Dashboard() {
  const { profile } = useAuth()
  const { company, loading: companyLoading } = useCompany()
  const navigate = useNavigate()

  const [posts, setPosts]           = useState([])
  const [accounts, setAccounts]     = useState([])
  const [dataLoading, setDataLoading] = useState(false)

  useEffect(() => {
    if (!company?.id) return
    setDataLoading(true)
    Promise.all([
      getPosts(company.id),
      getSocialAccounts(company.id),
    ])
      .then(([postSnap, accSnap]) => {
        setPosts(postSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
        setAccounts(accSnap.docs.map((d) => ({ id: d.id, ...d.data() })))
      })
      .finally(() => setDataLoading(false))
  }, [company?.id])

  // Redirect to main dashboard if no company selected
  useEffect(() => {
    if (!companyLoading && profile && !profile.companyId) {
      navigate('/')
    }
  }, [companyLoading, profile, navigate])

  // Still resolving auth/company — show spinner briefly
  if (companyLoading) return <LoadingSpinner />

  const total     = posts.length
  const scheduled = posts.filter((p) => p.status === 'scheduled').length
  const published = posts.filter((p) => p.status === 'published').length
  const failed    = posts.filter((p) => p.status === 'failed').length
  const connected = accounts.filter((a) => a.status === 'connected').length

  const upcoming = posts
    .filter((p) => p.status === 'scheduled' && p.scheduledAt)
    .sort((a, b) => a.scheduledAt?.seconds - b.scheduledAt?.seconds)
    .slice(0, 5)

  const stats = [
    { label: 'Total Posts',      value: total,     icon: FileText,     color: 'text-blue-600',   bg: 'bg-blue-50' },
    { label: 'Scheduled',        value: scheduled,  icon: Clock,        color: 'text-yellow-600', bg: 'bg-yellow-50' },
    { label: 'Published',        value: published,  icon: CheckCircle2, color: 'text-green-600',  bg: 'bg-green-50' },
    { label: 'Failed',           value: failed,     icon: XCircle,      color: 'text-red-600',    bg: 'bg-red-50' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">
            Welcome back, {profile?.name?.split(' ')[0]}!
          </p>
        </div>
        <Link to="/posts/create" className="btn-primary flex items-center gap-2 self-start sm:self-auto">
          <PlusCircle size={18} /> Create New Post
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="card">
            <div className={`inline-flex p-2.5 rounded-lg ${bg} mb-3`}>
              <Icon size={20} className={color} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-sm text-gray-500">{label}</p>
          </div>
        ))}
      </div>

      {/* Connected platforms */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800">Connected Platforms</h2>
          <Link to="/connect" className="text-sm text-primary-600 hover:underline flex items-center gap-1">
            <Share2 size={14} /> Manage
          </Link>
        </div>
        {accounts.length === 0 ? (
          <div className="flex items-center gap-3 text-gray-400 py-4">
            <AlertCircle size={20} />
            <p className="text-sm">No platforms connected yet.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {accounts.map((acc) => (
              <span
                key={acc.id}
                className={acc.status === 'connected' ? 'badge-success' : 'badge-warning'}
              >
                {capitalize(acc.platform)} – {acc.status}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming posts */}
      <div className="card">
        <h2 className="font-semibold text-gray-800 mb-4">Upcoming Scheduled Posts</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-gray-400">No scheduled posts.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {upcoming.map((post) => (
              <li key={post.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-800 line-clamp-1">{post.caption || '(no caption)'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {post.platforms?.join(', ')}
                  </p>
                </div>
                <span className="badge-info shrink-0 text-xs whitespace-nowrap">
                  {post.scheduledAt?.seconds
                    ? format(new Date(post.scheduledAt.seconds * 1000), 'MMM d, h:mm a')
                    : 'Unknown time'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)
