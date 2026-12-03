import { useState, useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import toast from 'react-hot-toast'
import {
  Clock, Send, Image, Film, RefreshCw,
  CheckCircle2, XCircle, Loader, Trash2,
} from 'lucide-react'
import { useAuth }    from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import LoadingSpinner from '../components/LoadingSpinner'
import { format }     from 'date-fns'

const SERVER = 'http://localhost:3001'

const STATUS_STYLE = {
  pending:    { label: 'Pending',    cls: 'badge-info' },
  processing: { label: 'Publishing', cls: 'badge-warning' },
  posted:     { label: 'Posted',     cls: 'badge-success' },
  failed:     { label: 'Failed',     cls: 'badge-error' },
  cancelled:  { label: 'Cancelled',  cls: 'badge-gray' },
}

export default function SchedulePost() {
  const { user }    = useAuth()
  const { company } = useCompany()

  const [accounts, setAccounts]  = useState([])
  const [posts, setPosts]        = useState([])
  const [loading, setLoading]    = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const { register, handleSubmit, control, reset,
          formState: { errors } } = useForm()

  // ── Load connected Facebook accounts ─────────────────────────────────────
  const loadAccounts = async () => {
    if (!company?.id) return
    try {
      const res  = await fetch(`${SERVER}/api/facebook/accounts?companyId=${company.id}`)
      const data = await res.json()
      setAccounts((data.accounts || []).filter(a => a.status === 'connected'))
    } catch { setAccounts([]) }
  }

  // ── Load scheduled posts ─────────────────────────────────────────────────
  const loadPosts = async () => {
    if (!company?.id) return
    try {
      const res  = await fetch(`${SERVER}/api/posts?companyId=${company.id}`)
      const data = await res.json()
      setPosts(data.posts || [])
    } catch { setPosts([]) }
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([loadAccounts(), loadPosts()]).finally(() => setLoading(false))
  }, [company?.id])

  // ── Submit ────────────────────────────────────────────────────────────────
  const onSubmit = async (data) => {
    setSubmitting(true)
    try {
      const scheduledUtc = new Date(data.scheduledAt).toISOString()
      const res = await fetch(`${SERVER}/api/posts`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId:          user.uid,
          companyId:       company.id,
          socialAccountId: data.socialAccountId,
          platform:        'facebook',
          message:         data.message || null,
          imageUrl:        data.imageUrl || null,
          videoUrl:        data.videoUrl || null,
          scheduledAt:     scheduledUtc,
        }),
      })
      const result = await res.json()
      if (!res.ok) throw new Error(result.error)
      toast.success('Post scheduled! ✅')
      reset()
      loadPosts()
    } catch (err) {
      toast.error(err.message || 'Failed to schedule post.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Post Now ─────────────────────────────────────────────────────────────
  const postNow = async (postId) => {
    try {
      const res = await fetch(`${SERVER}/api/posts/${postId}/publish-now`, { method: 'POST' })
      const result = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(result.error || 'Failed to publish.')
      toast.success(result.postId ? `Published to Facebook! (${result.postId})` : 'Published to Facebook!')
      loadPosts()
    } catch (err) {
      toast.error(err.message || 'Failed.')
      loadPosts()
    }
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  const deletePost = async (postId) => {
    if (!confirm('Delete this post?')) return
    try {
      await fetch(`${SERVER}/api/posts/${postId}`, { method: 'DELETE' })
      toast.success('Post deleted.')
      loadPosts()
    } catch { toast.error('Failed.') }
  }

  if (loading) return <LoadingSpinner />

  return (
    <div className="max-w-3xl mx-auto space-y-8">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Clock size={22} className="text-primary-600" /> Schedule Post
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Schedule posts to be auto-published to your Facebook Page.
        </p>
      </div>

      {/* No accounts warning */}
      {accounts.length === 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm text-yellow-800">
          No connected Facebook Pages found. Go to{' '}
          <a href="/connect" className="underline font-medium">Social Connect</a> and connect Facebook first.
        </div>
      )}

      {/* Create form */}
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5">
        <h2 className="font-semibold text-gray-800">New Scheduled Post</h2>

        {/* Account picker */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Facebook Page *
          </label>
          <select
            className="input-field"
            {...register('socialAccountId', { required: 'Select a page' })}
          >
            <option value="">Select a page…</option>
            {accounts.map(a => (
              <option key={a.pageId} value={a.pageId}>
                {a.pageName} ({a.pageId})
              </option>
            ))}
          </select>
          {errors.socialAccountId && (
            <p className="text-red-500 text-xs mt-1">{errors.socialAccountId.message}</p>
          )}
        </div>

        {/* Message */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
          <textarea
            rows={4}
            className="input-field resize-none"
            placeholder="What do you want to post?"
            {...register('message')}
          />
        </div>

        {/* Image URL */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <Image size={14} /> Image URL (optional)
          </label>
          <input
            className="input-field"
            placeholder="https://..."
            {...register('imageUrl')}
          />
        </div>

        {/* Video URL */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1">
            <Film size={14} /> Video URL (optional)
          </label>
          <input
            className="input-field"
            placeholder="https://..."
            {...register('videoUrl')}
          />
        </div>

        {/* Date/time picker — shows local timezone */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Schedule Date & Time * <span className="text-gray-400 font-normal">(your local timezone)</span>
          </label>
          <Controller
            name="scheduledAt"
            control={control}
            rules={{
              required: 'Pick a date and time',
              validate: v => !v || new Date(v) > new Date() || 'Must be in the future',
            }}
            render={({ field }) => (
              <DatePicker
                selected={field.value ? new Date(field.value) : null}
                onChange={d => field.onChange(d?.toISOString())}
                showTimeSelect
                timeIntervals={5}
                dateFormat="MMMM d, yyyy h:mm aa"
                minDate={new Date()}
                placeholderText="Select date and time…"
                className="input-field w-full"
              />
            )}
          />
          {errors.scheduledAt && (
            <p className="text-red-500 text-xs mt-1">{errors.scheduledAt.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || accounts.length === 0}
          className="btn-primary w-full flex items-center justify-center gap-2 py-3"
        >
          {submitting ? <Loader size={16} className="animate-spin" /> : <Send size={16} />}
          {submitting ? 'Scheduling…' : 'Schedule Post'}
        </button>
      </form>

      {/* Scheduled posts list */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800">Scheduled Posts</h2>
          <button
            onClick={loadPosts}
            className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1"
          >
            <RefreshCw size={12} /> Refresh
          </button>
        </div>

        {posts.length === 0 ? (
          <div className="card text-center py-10 text-gray-400">
            <Clock size={28} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">No scheduled posts yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map(post => {
              const st  = STATUS_STYLE[post.status] || STATUS_STYLE.pending
              const tsSeconds = post.scheduled_at?._seconds ?? post.scheduled_at?.seconds
              const scheduledDate = tsSeconds
                ? new Date(tsSeconds * 1000)
                : (typeof post.scheduled_at === 'string' ? new Date(post.scheduled_at) : null)

              return (
                <div key={post.id} className="card flex gap-4 items-start">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={st.cls}>{st.label}</span>
                      <span className="text-xs text-gray-400 capitalize">{post.platform}</span>
                    </div>
                    <p className="text-sm text-gray-800 line-clamp-2">
                      {post.message || <span className="italic text-gray-400">(media only)</span>}
                    </p>
                    {scheduledDate && (
                      <p className="text-xs text-gray-400 mt-1">
                        🕐 {format(scheduledDate, 'MMM d, yyyy h:mm a')}
                      </p>
                    )}
                    {post.platform_post_id && (
                      <p className="text-xs text-green-600 mt-1">
                        ✅ FB post: {post.platform_post_id}
                      </p>
                    )}
                    {post.error && (
                      <p className="text-xs text-red-500 mt-1">❌ {post.error}</p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col gap-1 shrink-0">
                    {post.status === 'pending' && (
                      <button
                        onClick={() => postNow(post.id)}
                        title="Post now"
                        className="p-2 text-primary-600 hover:bg-primary-50 rounded-lg text-xs font-medium"
                      >
                        <Send size={14} />
                      </button>
                    )}
                    {post.status !== 'processing' && (
                      <button
                        onClick={() => deletePost(post.id)}
                        title="Delete"
                        className="p-2 text-red-400 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
