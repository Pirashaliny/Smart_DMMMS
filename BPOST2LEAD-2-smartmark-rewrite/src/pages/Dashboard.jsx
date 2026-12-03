import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { collection, doc, limit, orderBy, query } from 'firebase/firestore'
import { CheckCircle2, Circle, MessageCircle, Trophy, Wallet, Send, Sparkles } from 'lucide-react'
import { db } from '../lib/firebase'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery, useLiveDoc } from '../lib/hooks'
import { lkr, monthKey, toDate, fmtDateTime } from '../lib/format'
import { PLAN_LIMITS } from '../lib/constants'
import { PageHeader, Spinner, Stat, PostBadge } from '../components/ui'

function startOfMonth() {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export default function Dashboard() {
  const { company, companyId } = useCompany()
  const posts = useLiveQuery(query(collection(db, 'companies', companyId, 'posts'), orderBy('createdAt', 'desc'), limit(300)), companyId)
  const leads = useLiveQuery(query(collection(db, 'companies', companyId, 'leads'), orderBy('createdAt', 'desc'), limit(1000)), companyId)
  const channels = useLiveQuery(collection(db, 'companies', companyId, 'channels'), companyId)
  const usage = useLiveDoc(doc(db, 'companies', companyId, 'usage', monthKey()), `${companyId}-${monthKey()}`)

  const stats = useMemo(() => {
    const since = startOfMonth()
    const monthLeads = leads.data.filter((l) => (toDate(l.createdAt) || new Date()) >= since)
    const won = monthLeads.filter((l) => l.status === 'won')
    const monthPosts = posts.data.filter((p) => (toDate(p.publishedAt) || toDate(p.scheduledAt) || toDate(p.createdAt) || new Date()) >= since)
    const byPost = {}
    for (const l of monthLeads) {
      if (!l.sourcePostId) continue
      byPost[l.sourcePostId] ||= { inquiries: 0, won: 0, value: 0 }
      byPost[l.sourcePostId].inquiries++
      if (l.status === 'won') { byPost[l.sourcePostId].won++; byPost[l.sourcePostId].value += Number(l.value || 0) }
    }
    const top = Object.entries(byPost)
      .map(([id, s]) => ({ post: posts.data.find((p) => p.id === id), ...s }))
      .filter((x) => x.post)
      .sort((a, b) => b.inquiries - a.inquiries)
      .slice(0, 5)
    return {
      inquiries: monthLeads.length,
      won: won.length,
      value: won.reduce((s, l) => s + Number(l.value || 0), 0),
      published: monthPosts.filter((p) => ['published', 'partially_published'].includes(p.status)).length,
      scheduled: posts.data.filter((p) => p.status === 'scheduled').length,
      failed: monthPosts.filter((p) => p.status === 'failed').length,
      attributed: monthLeads.filter((l) => l.sourcePostId).length,
      top,
    }
  }, [posts.data, leads.data])

  if (posts.loading || leads.loading) return <Spinner />

  const connected = channels.data.filter((c) => c.status === 'connected')
  const checklist = [
    { done: !!(company.description && company.products), label: 'Fill in business profile (AI uses it)', to: '/settings' },
    { done: connected.some((c) => c.platform !== 'whatsapp'), label: 'Connect Facebook / Instagram', to: '/channels' },
    { done: connected.some((c) => c.platform === 'whatsapp'), label: 'Connect WhatsApp (our team helps)', to: '/channels' },
    { done: posts.data.some((p) => p.status !== 'draft'), label: 'Publish your first post', to: '/posts/new' },
    { done: leads.data.length > 0, label: 'Get your first WhatsApp inquiry', to: '/leads' },
  ]
  const limits = PLAN_LIMITS[company.plan] || PLAN_LIMITS.trial
  const aiUsed = usage.data?.aiGenerations || 0
  const trialDays = company.plan === 'trial' && company.trialEndsAt
    ? Math.max(0, Math.ceil((toDate(company.trialEndsAt) - Date.now()) / 86400000)) : null

  return (
    <div>
      <PageHeader title={`Hello, ${company.name}`} subtitle="This month at a glance"
        actions={<Link to="/posts/new" className="btn-primary">Create post</Link>} />

      {trialDays !== null && (
        <div className={`mb-6 rounded-xl px-4 py-3 text-sm ${trialDays <= 3 ? 'bg-red-50 text-red-800' : 'bg-primary-50 text-primary-800'}`}>
          {trialDays > 0 ? `Free trial: ${trialDays} day${trialDays === 1 ? '' : 's'} left.` : 'Your trial has ended.'}{' '}
          <Link to="/settings?tab=plan" className="font-semibold underline">See plans</Link>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Stat label="WhatsApp inquiries" value={stats.inquiries} sub={`${stats.attributed} from your posts`} icon={MessageCircle} />
        <Stat label="Orders won" value={stats.won} icon={Trophy} />
        <Stat label="Sales value" value={lkr(stats.value)} sub="from leads marked won" icon={Wallet} />
        <Stat label="Posts published" value={stats.published} sub={`${stats.scheduled} scheduled · ${stats.failed} failed`} icon={Send} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card lg:col-span-2">
          <h2 className="font-semibold mb-4">Top posts by inquiries</h2>
          {stats.top.length === 0 ? (
            <p className="text-sm text-gray-500">When customers tap the “Order on WhatsApp” link in your posts, you will see which posts bring the most inquiries and sales here.</p>
          ) : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-gray-500 border-b"><th className="py-2">Post</th><th>Inquiries</th><th>Won</th><th className="text-right">Value</th></tr></thead>
              <tbody>
                {stats.top.map(({ post, inquiries, won, value }) => (
                  <tr key={post.id} className="border-b border-gray-50">
                    <td className="py-2 pr-2"><p className="line-clamp-1">{post.caption || '(no caption)'}</p><p className="text-xs text-gray-400">#{post.trackingCode} · {fmtDateTime(post.publishedAt || post.scheduledAt)}</p></td>
                    <td>{inquiries}</td><td>{won}</td><td className="text-right">{lkr(value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="space-y-6">
          {checklist.some((c) => !c.done) && (
            <div className="card">
              <h2 className="font-semibold mb-3">Get set up</h2>
              <ul className="space-y-2">
                {checklist.map((c) => (
                  <li key={c.label}>
                    <Link to={c.to} className="flex items-center gap-2 text-sm">
                      {c.done ? <CheckCircle2 size={16} className="text-green-600" /> : <Circle size={16} className="text-gray-300" />}
                      <span className={c.done ? 'text-gray-400 line-through' : 'text-gray-800'}>{c.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="card">
            <div className="flex items-center gap-2 mb-2"><Sparkles size={16} className="text-primary-600" /><h2 className="font-semibold">AI this month</h2></div>
            <p className="text-sm text-gray-600">{aiUsed} / {limits.aiGenerations} generations · {limits.label} plan</p>
            <div className="h-2 bg-gray-100 rounded-full mt-2"><div className="h-2 bg-primary-600 rounded-full" style={{ width: `${Math.min(100, (aiUsed / limits.aiGenerations) * 100)}%` }} /></div>
          </div>
          <div className="card">
            <h2 className="font-semibold mb-3">Recent posts</h2>
            {posts.data.slice(0, 4).map((p) => (
              <div key={p.id} className="flex items-center justify-between py-1.5 text-sm">
                <span className="truncate pr-2">{p.caption || '(no caption)'}</span><PostBadge status={p.status} />
              </div>
            ))}
            {posts.data.length === 0 && <p className="text-sm text-gray-500">No posts yet.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
