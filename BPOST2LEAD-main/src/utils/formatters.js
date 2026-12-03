import { format, formatDistanceToNow } from 'date-fns'

/** Format a Firestore Timestamp or JS Date for display. */
export function formatDate(ts, pattern = 'MMM d, yyyy') {
  if (!ts) return '—'
  const date = ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts)
  return format(date, pattern)
}

/** Human-friendly relative time ("2 hours ago"). */
export function timeAgo(ts) {
  if (!ts) return '—'
  const date = ts?.seconds ? new Date(ts.seconds * 1000) : new Date(ts)
  return formatDistanceToNow(date, { addSuffix: true })
}

/** Bytes → human-readable string. */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / k ** i).toFixed(1)} ${sizes[i]}`
}
