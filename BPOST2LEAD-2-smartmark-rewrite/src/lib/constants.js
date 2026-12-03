export const LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'ta', label: 'தமிழ் (Tamil)' },
  { id: 'si', label: 'සිංහල (Sinhala)' },
  { id: 'tanglish', label: 'Tanglish (Tamil in English letters)' },
  { id: 'singlish', label: 'Singlish (Sinhala in English letters)' },
]

export const VOICES = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'professional', label: 'Professional' },
  { id: 'fun', label: 'Fun' },
  { id: 'premium', label: 'Premium' },
]

export const GOALS = [
  { id: 'sell', label: 'Sell a product / offer' },
  { id: 'announce', label: 'Announce news' },
  { id: 'engage', label: 'Get people talking' },
  { id: 'festival', label: 'Festival greeting' },
]

export const ROLES = ['owner', 'admin', 'editor', 'viewer']
const RANK = { viewer: 1, editor: 2, admin: 3, owner: 4 }
export const atLeast = (role, min) => (RANK[role] || 0) >= RANK[min]

export const POST_STATUS = {
  draft: { label: 'Draft', cls: 'badge-gray' },
  scheduled: { label: 'Scheduled', cls: 'badge-info' },
  publishing: { label: 'Publishing', cls: 'badge-warning' },
  published: { label: 'Published', cls: 'badge-success' },
  partially_published: { label: 'Partly published', cls: 'badge-warning' },
  failed: { label: 'Failed', cls: 'badge-error' },
  cancelled: { label: 'Cancelled', cls: 'badge-gray' },
  queued: { label: 'Queued', cls: 'badge-info' },
}

export const LEAD_STATUS = {
  new: { label: 'New', cls: 'badge-info' },
  contacted: { label: 'Contacted', cls: 'badge-warning' },
  won: { label: 'Won', cls: 'badge-success' },
  lost: { label: 'Lost', cls: 'badge-gray' },
}

export const PLAN_LIMITS = {
  trial: { label: 'Trial', aiGenerations: 30, posts: 30, members: 2 },
  starter: { label: 'Starter', aiGenerations: 60, posts: 60, members: 1 },
  business: { label: 'Business', aiGenerations: 200, posts: 200, members: 3 },
  agency: { label: 'Agency', aiGenerations: 600, posts: 1000, members: 10 },
  dfy: { label: 'Done-for-you', aiGenerations: 600, posts: 1000, members: 10 },
}

export const PLATFORM = {
  facebook: { label: 'Facebook', color: '#1877F2' },
  instagram: { label: 'Instagram', color: '#E1306C' },
  whatsapp: { label: 'WhatsApp', color: '#25D366' },
}
