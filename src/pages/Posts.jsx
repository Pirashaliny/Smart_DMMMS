import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PlusCircle, Trash2, RefreshCw, Edit, Calendar, List,
} from 'lucide-react'
import { usePosts }  from '../hooks/usePosts'
import LoadingSpinner from '../components/LoadingSpinner'
import { format }     from 'date-fns'
import toast from 'react-hot-toast'

const STATUS_TABS = ['all', 'draft', 'scheduled', 'published', 'failed']

const STATUS_BADGE = {
  draft:      'badge-gray',
  scheduled:  'badge-info',
  publishing: 'badge-warning',
  published:  'badge-success',
  failed:     'badge-error',
}

export default function Posts() {
  const { posts, loading, error, editPost, removePost } = usePosts()
  const [activeTab, setActiveTab] = useState('all')
  const [view, setView]           = useState('list') // 'list' | 'calendar'

  const filtered = activeTab === 'all'
    ? posts
    : posts.filter((p) => p.status === activeTab)

  const handleDelete = async (post) => {
    if (!confirm(`Delete this post?\n"${post.caption?.slice(0, 60) || '(no caption)'}"…`)) return
    try {
      await removePost(post.id)
      toast.success('Post deleted.')
    } catch {
      toast.error('Failed to delete post.')
    }
  }

  const handleRetry = async (post) => {
    try {
      await editPost(post.id, { status: 'publishing', retryCount: (post.retryCount || 0) + 1 })
      toast.success('Post queued for retry.')
    } catch {
      toast.error('Retry failed.')
    }
  }

  if (loading) return <LoadingSpinner />

  if (error) return (
    <div className="card text-center py-10">
      <p className="text-red-500 text-sm">Error loading posts: {error}</p>
      <p className="text-xs text-gray-400 mt-1">Check Firebase rules or connection.</p>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Post Management</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('list')}
            className={`p-2 rounded-lg border ${view === 'list' ? 'bg-primary-50 border-primary-300 text-primary-700' : 'border-gray-200 text-gray-500'}`}
            title="List view"
          >
            <List size={18} />
          </button>
          <button
            onClick={() => setView('calendar')}
            className={`p-2 rounded-lg border ${view === 'calendar' ? 'bg-primary-50 border-primary-300 text-primary-700' : 'border-gray-200 text-gray-500'}`}
            title="Calendar view"
          >
            <Calendar size={18} />
          </button>
          <Link to="/posts/create" className="btn-primary flex items-center gap-2">
            <PlusCircle size={16} /> New Post
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium capitalize transition-colors ${
              activeTab === tab
                ? 'bg-white text-gray-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {view === 'list' ? (
        <PostListView
          posts={filtered}
          onDelete={handleDelete}
          onRetry={handleRetry}
        />
      ) : (
        <CalendarView posts={posts} />
      )}
    </div>
  )
}

function PostListView({ posts, onDelete, onRetry }) {
  if (posts.length === 0) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-400">No posts in this category.</p>
        <Link to="/posts/create" className="btn-primary mt-4 inline-flex items-center gap-2">
          <PlusCircle size={16} /> Create your first post
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {posts.map((post) => (
        <div key={post.id} className="card flex gap-4 items-start">
          {/* Media thumbnail */}
          {post.mediaUrls?.[0] ? (
            post.mediaType === 'image' ? (
              <img
                src={post.mediaUrls[0]}
                alt=""
                className="h-16 w-16 rounded-lg object-cover shrink-0 bg-gray-100"
                onError={(e) => {
                  e.target.style.display = 'none'
                  e.target.nextSibling.style.display = 'flex'
                }}
              />
            ) : (
              <div className="h-16 w-16 rounded-lg bg-gray-800 flex items-center justify-center shrink-0">
                <span className="text-2xl">▶️</span>
              </div>
            )
          ) : (
            <div className="h-16 w-16 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-2xl">
              📝
            </div>
          )}

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium text-gray-800 line-clamp-2">
                {post.caption || '(no caption)'}
              </p>
              <span className={`${STATUS_BADGE[post.status] || 'badge-gray'} shrink-0`}>
                {post.status}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {Array.isArray(post.platforms)
                ? post.platforms.map((p) => (
                    <span key={p} className="badge-info text-xs capitalize">{p}</span>
                  ))
                : post.platforms
                  ? <span className="badge-info text-xs capitalize">{post.platforms}</span>
                  : null
              }
            </div>
            {post.scheduledAt?.seconds && (
              <p className="text-xs text-gray-400 mt-1">
                Scheduled: {format(new Date(post.scheduledAt.seconds * 1000), 'MMM d, yyyy h:mm a')}
              </p>
            )}
            {post.publishedAt?.seconds && (
              <p className="text-xs text-gray-400 mt-1">
                Published: {format(new Date(post.publishedAt.seconds * 1000), 'MMM d, yyyy h:mm a')}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-1 shrink-0">
            {post.status === 'failed' && (
              <button
                onClick={() => onRetry(post)}
                title="Retry"
                className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg"
              >
                <RefreshCw size={16} />
              </button>
            )}
            <button
              onClick={() => onDelete(post)}
              title="Delete"
              className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Simple calendar view: group scheduled posts by date. */
function CalendarView({ posts }) {
  const scheduled = posts.filter((p) => p.status === 'scheduled' && p.scheduledAt?.seconds)

  const byDate = {}
  scheduled.forEach((post) => {
    const dateKey = format(new Date(post.scheduledAt.seconds * 1000), 'yyyy-MM-dd')
    if (!byDate[dateKey]) byDate[dateKey] = []
    byDate[dateKey].push(post)
  })

  const sortedDates = Object.keys(byDate).sort()

  if (sortedDates.length === 0) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-400">No scheduled posts to display on the calendar.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {sortedDates.map((date) => (
        <div key={date} className="card">
          <h3 className="font-semibold text-gray-700 mb-3">
            {format(new Date(date), 'EEEE, MMMM d, yyyy')}
          </h3>
          <ul className="space-y-2">
            {byDate[date].map((post) => (
              <li key={post.id} className="flex items-center gap-3 text-sm">
                <span className="text-gray-400 w-16 shrink-0">
                  {format(new Date(post.scheduledAt.seconds * 1000), 'h:mm a')}
                </span>
                <span className="text-gray-700 line-clamp-1 flex-1">{post.caption || '(no caption)'}</span>
                <div className="flex gap-1">
                  {post.platforms?.map((p) => (
                    <span key={p} className="badge-info capitalize">{p}</span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
