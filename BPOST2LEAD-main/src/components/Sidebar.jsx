import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Share2, PlusSquare,
  FileText, MessageCircle, Building2,
  X, Settings, LogOut, Lock,
} from 'lucide-react'
import { useCompany } from '../context/CompanyContext'
import { useAuth } from '../context/AuthContext'
import { switchActiveCompany } from '../firebase/firestore'
import toast from 'react-hot-toast'

const navItems = [
  { to: '/dashboard',    label: 'Dashboard',       icon: LayoutDashboard },
  { to: '/connect',      label: 'Social Connect',   icon: Share2 },
  { to: '/posts/create', label: 'Create Post',      icon: PlusSquare },
  { to: '/posts',        label: 'Post Management',  icon: FileText },
  { to: '/whatsapp',     label: 'WhatsApp Auto',    icon: MessageCircle },
]

export default function Sidebar({ open, onClose }) {
  const { company }       = useCompany()
  const { user, refreshProfile } = useAuth()
  const navigate          = useNavigate()

  const handleLockOut = async () => {
    try {
      // Clear active company → go to main companies list
      await switchActiveCompany(user.uid, null)
      await refreshProfile()
      navigate('/')
    } catch {
      toast.error('Failed to lock out.')
    }
  }

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} />
      )}

      <aside className={`
        fixed inset-y-0 left-0 z-40 w-64 flex flex-col
        bg-gray-900 text-white
        transition-transform duration-300 ease-in-out
        ${open ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:static lg:z-auto
      `}>

        {/* Logo */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary-600 flex items-center justify-center">
              <Share2 size={15} className="text-white" />
            </div>
            <span className="text-base font-bold text-white">DMMMS</span>
          </div>
          <button onClick={onClose} className="lg:hidden text-gray-500 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {/* Company chip */}
        {company ? (
          <div className="mx-3 my-3 px-3 py-2.5 bg-gray-800 rounded-xl flex items-center gap-3">
            {company.logoURL ? (
              <img src={company.logoURL} alt="" className="h-9 w-9 rounded-lg object-cover shrink-0" />
            ) : (
              <div className="h-9 w-9 rounded-lg bg-primary-700 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold text-white">{company.name[0]}</span>
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs text-gray-400 uppercase tracking-wide leading-none mb-0.5">Company</p>
              <p className="text-sm font-semibold text-white truncate">{company.name}</p>
            </div>
          </div>
        ) : (
          <div className="mx-3 my-3 px-3 py-2.5 bg-orange-900/30 border border-orange-800/50 rounded-xl">
            <p className="text-xs text-orange-400">No company selected</p>
          </div>
        )}

        {/* Nav links */}
        <nav className="flex-1 px-3 py-1 space-y-0.5 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-900/40'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}

          {/* Divider */}
          <div className="border-t border-gray-800 my-2" />

          {/* Company Settings */}
          {company && (
            <NavLink
              to="/company/settings"
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gray-700 text-white'
                    : 'text-gray-400 hover:bg-gray-800 hover:text-white'
                }`
              }
            >
              <Settings size={17} />
              Company Settings
            </NavLink>
          )}

          {/* Register New Company */}
          <NavLink
            to="/company/register"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-orange-500 text-white'
                  : 'text-orange-400 hover:bg-orange-500/10 hover:text-orange-300'
              }`
            }
          >
            <Building2 size={17} />
            Register Company
          </NavLink>
        </nav>

        {/* Bottom: Lock Out */}
        <div className="p-3 border-t border-gray-800">
          <button
            onClick={handleLockOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-400 hover:bg-red-900/20 hover:text-red-400 transition-all"
          >
            <Lock size={17} />
            Lock Out
          </button>
          <p className="text-xs text-gray-600 text-center mt-2">© 2026 DMMMS</p>
        </div>
      </aside>
    </>
  )
}
