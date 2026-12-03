import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus, Building2, ChevronRight, LogOut,
  Share2, MoreVertical, Pencil, Trash2, X, Save,
} from 'lucide-react'
import { useAuth }  from '../context/AuthContext'
import { logout }   from '../firebase/auth'
import {
  getUserCompanies, switchActiveCompany,
  deleteCompany, updateCompany,
} from '../firebase/firestore'
import { uploadToCloudinary } from '../utils/cloudinary'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'

// ─── Real Social Media SVG Icons ─────────────────────────────────────────────
const SocialIcons = () => (
  <div className="flex gap-2.5 mt-6">
    {/* Facebook */}
    <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{background:'#1877F2'}}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
        <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z"/>
      </svg>
    </div>
    {/* Instagram */}
    <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{background:'radial-gradient(circle at 30% 107%, #fdf497 0%, #fd5949 45%, #d6249f 60%, #285AEB 90%)'}}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
        <circle cx="12" cy="12" r="4"/>
        <circle cx="17.5" cy="6.5" r="1" fill="white" stroke="none"/>
      </svg>
    </div>
    {/* LinkedIn */}
    <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{background:'#0A66C2'}}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
        <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z"/>
        <circle cx="4" cy="4" r="2"/>
      </svg>
    </div>
    {/* TikTok */}
    <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-black border border-white/10">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z"/>
      </svg>
    </div>
    {/* YouTube */}
    <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{background:'#FF0000'}}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
        <path d="M22.54 6.42a2.78 2.78 0 00-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 001.46 6.42 29 29 0 001 12a29 29 0 00.46 5.58A2.78 2.78 0 003.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 001.95-1.95A29 29 0 0023 12a29 29 0 00-.46-5.58z"/>
        <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="#FF0000"/>
      </svg>
    </div>
    {/* WhatsApp */}
    <div className="h-9 w-9 rounded-xl flex items-center justify-center" style={{background:'#25D366'}}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
        <path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.558 4.126 1.533 5.857L.057 23.6a.5.5 0 00.609.61l5.857-1.512A11.942 11.942 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.6a9.572 9.572 0 01-4.861-1.325l-.349-.207-3.617.933.961-3.513-.228-.361A9.556 9.556 0 012.4 12c0-5.292 4.308-9.6 9.6-9.6 5.292 0 9.6 4.308 9.6 9.6 0 5.292-4.308 9.6-9.6 9.6z"/>
      </svg>
    </div>
  </div>
)

const gradients = [
  'from-blue-600 to-indigo-700',
  'from-violet-600 to-purple-700',
  'from-emerald-500 to-teal-700',
  'from-orange-500 to-rose-600',
  'from-cyan-500 to-blue-700',
]

// ─── Edit Company Modal ───────────────────────────────────────────────────────
function EditModal({ company, onClose, onSaved }) {
  const [name, setName]           = useState(company.name || '')
  const [industry, setIndustry]   = useState(company.industry || '')
  const [logoFile, setLogoFile]   = useState(null)
  const [logoPreview, setLogoPreview] = useState(company.logoURL || null)
  const [saving, setSaving]       = useState(false)

  const handleLogo = (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setLogoFile(f)
    setLogoPreview(URL.createObjectURL(f))
  }

  const handleSave = async () => {
    if (!name.trim()) { toast.error('Company name required'); return }
    setSaving(true)
    try {
      let logoURL = company.logoURL || null
      if (logoFile) {
        logoURL = await uploadToCloudinary(logoFile, null, 'dmm-saas/logos').then(r => r.url)
      }
      await updateCompany(company.id, { name: name.trim(), industry, logoURL })
      toast.success('Company updated!')
      onSaved()
      onClose()
    } catch {
      toast.error('Update failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
      <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-white font-bold text-lg">Edit Company</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white">
            <X size={20} />
          </button>
        </div>

        {/* Logo */}
        <div className="flex items-center gap-4 mb-5">
          <div className="h-14 w-14 rounded-xl overflow-hidden bg-gray-800 border border-white/10 flex items-center justify-center shrink-0">
            {logoPreview
              ? <img src={logoPreview} alt="" className="h-full w-full object-cover" />
              : <span className="text-xl font-bold text-gray-400">{name[0]?.toUpperCase()}</span>
            }
          </div>
          <label className="cursor-pointer text-sm text-primary-400 hover:text-primary-300 border border-primary-700 hover:border-primary-500 px-3 py-1.5 rounded-lg transition-colors">
            Change Logo
            <input type="file" accept="image/*" className="hidden" onChange={handleLogo} />
          </label>
        </div>

        {/* Name */}
        <div className="mb-4">
          <label className="text-xs text-gray-400 mb-1 block">Company Name</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full bg-gray-800 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-primary-500"
          />
        </div>

        {/* Industry */}
        <div className="mb-6">
          <label className="text-xs text-gray-400 mb-1 block">Industry</label>
          <input
            value={industry}
            onChange={e => setIndustry(e.target.value)}
            className="w-full bg-gray-800 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-primary-500"
          />
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 py-2.5 rounded-xl text-sm font-medium transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function MainDashboard() {
  const { user, profile, refreshProfile } = useAuth()
  const navigate  = useNavigate()
  const [companies, setCompanies] = useState([])
  const [loading, setLoading]     = useState(true)
  const [switching, setSwitching] = useState(null)
  const [menuOpen, setMenuOpen]   = useState(null)   // company id with menu open
  const [editCompany, setEditCompany] = useState(null)

  const fetchCompanies = async () => {
    if (!user) return
    const list = await getUserCompanies(user.uid)
    const unique = list.filter((c, i, arr) => arr.findIndex(x => x.id === c.id) === i)
    setCompanies(unique)
  }

  useEffect(() => {
    setLoading(true)
    fetchCompanies().finally(() => setLoading(false))
  }, [user])

  const enterCompany = async (company) => {
    setSwitching(company.id)
    try {
      await switchActiveCompany(user.uid, company.id)
      await refreshProfile()
      navigate('/dashboard')
    } catch {
      toast.error('Failed to open company.')
      setSwitching(null)
    }
  }

  const handleDelete = async (company) => {
    if (!confirm(`Delete "${company.name}"? This cannot be undone.`)) return
    try {
      await deleteCompany(company.id, user.uid)
      await refreshProfile()
      toast.success('Company deleted.')
      fetchCompanies()
    } catch {
      toast.error('Delete failed.')
    }
    setMenuOpen(null)
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  if (loading) return <LoadingSpinner fullScreen />

  return (
    <div className="min-h-screen flex" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #0f172a 100%)' }}>

      {/* ── Left panel ── */}
      <div className="hidden lg:flex lg:w-5/12 flex-col justify-between p-14 relative overflow-hidden">
        <div className="absolute top-10 left-0 w-80 h-80 bg-primary-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-0 w-60 h-60 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Logo */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="h-10 w-10 rounded-xl bg-primary-600 flex items-center justify-center shadow-lg shadow-primary-900/50">
            <Share2 size={18} className="text-white" />
          </div>
          <span className="text-xl font-bold text-white tracking-tight">DMMMS</span>
        </div>

        {/* Hero text */}
        <div className="relative z-10">
          <h2 className="text-4xl font-bold text-white leading-snug">
            One dashboard.<br />
            <span className="text-primary-400">All platforms.</span><br />
            Zero hassle.
          </h2>
          <p className="text-gray-400 mt-4 text-sm leading-relaxed max-w-xs">
            Create, schedule and auto-publish posts across Facebook, Instagram, LinkedIn, TikTok, YouTube and WhatsApp from a single workspace.
          </p>
          <SocialIcons />
        </div>

        <p className="text-xs text-gray-700 relative z-10">© 2026 DMMMS</p>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex flex-col min-h-screen">

        {/* Header */}
        <header className="flex items-center justify-between px-8 py-5 border-b border-white/5">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="h-8 w-8 rounded-lg bg-primary-600 flex items-center justify-center">
              <Share2 size={14} className="text-white" />
            </div>
            <span className="text-base font-bold text-white">DMMMS</span>
          </div>
          <div className="hidden lg:block" />

          <div className="flex items-center gap-3">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" className="h-9 w-9 rounded-full ring-2 ring-white/10" />
            ) : (
              <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary-600 to-violet-600 flex items-center justify-center">
                <span className="text-sm font-bold text-white">
                  {(profile?.name || user?.email || 'U')[0].toUpperCase()}
                </span>
              </div>
            )}
            <div className="hidden sm:block">
              <p className="text-sm font-semibold text-white leading-tight">{profile?.name || 'User'}</p>
              <p className="text-xs text-gray-500 leading-tight truncate max-w-[160px]">{user?.email}</p>
            </div>
            <button onClick={handleLogout} title="Sign out" className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors">
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 flex flex-col justify-center px-8 py-10 max-w-md mx-auto w-full">

          <div className="mb-7">
            <h1 className="text-2xl font-bold text-white">
              Welcome back{profile?.name ? `, ${profile.name.split(' ')[0]}` : ''}! 👋
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              {companies.length === 0 ? 'Register your first company to get started.' : 'Select a workspace to manage.'}
            </p>
          </div>

          {/* Company cards */}
          <div className="space-y-3 mb-4">
            {companies.length === 0 ? (
              <div className="py-14 text-center border-2 border-dashed border-white/8 rounded-2xl">
                <Building2 size={36} className="text-gray-700 mx-auto mb-3" />
                <p className="text-gray-500 font-medium text-sm">No companies yet</p>
              </div>
            ) : (
              companies.map((company, idx) => (
                <div
                  key={company.id}
                  className="relative flex items-center gap-4 p-4 rounded-2xl border border-white/8 hover:border-primary-500/40 bg-white/3 hover:bg-white/6 transition-all group"
                >
                  {/* Avatar */}
                  {company.logoURL ? (
                    <img src={company.logoURL} alt="" className="h-12 w-12 rounded-xl object-cover shrink-0 ring-1 ring-white/10" />
                  ) : (
                    <div className={`h-12 w-12 rounded-xl bg-gradient-to-br ${gradients[idx % gradients.length]} flex items-center justify-center shrink-0 shadow-lg`}>
                      <span className="text-base font-bold text-white">
                        {company.name?.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()}
                      </span>
                    </div>
                  )}

                  {/* Info — click to enter */}
                  <button
                    className="flex-1 min-w-0 text-left"
                    onClick={() => !switching && enterCompany(company)}
                    disabled={!!switching}
                  >
                    <p className="text-white font-semibold text-sm truncate">{company.name}</p>
                    <p className="text-gray-500 text-xs mt-0.5">
                      {company.industry}{company.country ? ` · ${company.country}` : ''}
                    </p>
                  </button>

                  {/* Enter arrow */}
                  <button
                    onClick={() => !switching && enterCompany(company)}
                    disabled={!!switching}
                    className="shrink-0 text-gray-600 group-hover:text-primary-400 transition-colors mr-1"
                  >
                    {switching === company.id
                      ? <LoadingSpinner size="sm" />
                      : <ChevronRight size={18} />
                    }
                  </button>

                  {/* 3-dot menu */}
                  <div className="relative shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); setMenuOpen(menuOpen === company.id ? null : company.id) }}
                      className="p-1.5 text-gray-600 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {menuOpen === company.id && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(null)} />
                        <div className="absolute right-0 top-full mt-1 w-36 bg-gray-800 border border-white/10 rounded-xl shadow-xl z-20 py-1 overflow-hidden">
                          <button
                            onClick={() => { setEditCompany(company); setMenuOpen(null) }}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-300 hover:bg-white/8 transition-colors"
                          >
                            <Pencil size={14} /> Edit
                          </button>
                          <button
                            onClick={() => handleDelete(company)}
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-400 hover:bg-red-900/20 transition-colors"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Register new company */}
          <button
            onClick={() => navigate('/company/register')}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border-2 border-dashed border-white/10 hover:border-primary-500/50 text-gray-500 hover:text-primary-400 transition-all text-sm font-medium group"
          >
            <Plus size={16} className="group-hover:rotate-90 transition-transform duration-200" />
            Register New Company
          </button>
        </main>
      </div>

      {/* Edit modal */}
      {editCompany && (
        <EditModal
          company={editCompany}
          onClose={() => setEditCompany(null)}
          onSaved={fetchCompanies}
        />
      )}
    </div>
  )
}
