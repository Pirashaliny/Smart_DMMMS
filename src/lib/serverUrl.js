// Express/Supabase backend base URL.
// Local dev: http://localhost:3001 — production: set VITE_SERVER_URL.
export const SERVER = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'

/** Full "Order on WhatsApp" short-link for a post's tracking code. */
export function waTrackLink(code, companyId, whatsappNumber) {
  const params = new URLSearchParams()
  if (companyId) params.set('cid', companyId)
  if (whatsappNumber) params.set('wa', String(whatsappNumber).replace(/[^\d]/g, ''))
  return `${SERVER}/t/${code}?${params.toString()}`
}

/** Short tracking code, e.g. P-7KQ2. */
export function newTrackingCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return 'P-' + Array.from(bytes, (b) => chars[b % chars.length]).join('')
}
