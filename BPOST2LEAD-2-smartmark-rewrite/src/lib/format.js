import { format, formatDistanceToNow } from 'date-fns'

export const toDate = (ts) => (ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : ts ? new Date(ts) : null)

export const fmtDateTime = (ts) => {
  const d = toDate(ts)
  return d ? format(d, 'd MMM yyyy, h:mm a') : '—'
}

export const fmtAgo = (ts) => {
  const d = toDate(ts)
  return d ? formatDistanceToNow(d, { addSuffix: true }) : ''
}

export const lkr = (n) => `LKR ${Number(n || 0).toLocaleString('en-LK', { maximumFractionDigits: 0 })}`

/** "202611" key for the current month in Sri Lanka time (matches functions/src/plans.js). */
export function monthKey(date = new Date()) {
  const local = new Date(date.getTime() + 5.5 * 3600 * 1000)
  return `${local.getUTCFullYear()}${String(local.getUTCMonth() + 1).padStart(2, '0')}`
}

/** Short tracking code shown in WhatsApp links, e.g. P-7KQ2. */
export function newTrackingCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return 'P-' + Array.from(bytes, (b) => chars[b % chars.length]).join('')
}
