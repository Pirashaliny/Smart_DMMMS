import { Menu, LogOut, User, ChevronDown, LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { logout } from '../firebase/auth'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import NotificationBell from './NotificationBell'

export default function Navbar({ onMenuClick }) {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [dropdownOpen, setDropdownOpen] = useState(false)

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/login')
    } catch {
      toast.error('Failed to log out')
    }
  }

  return (
    <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0 h-16">

      {/* Left: hamburger (mobile) */}
      <button
        onClick={onMenuClick}
        className="lg:hidden p-2 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100"
      >
        <Menu size={20} />
      </button>

      {/* Page title area (desktop) */}
      <div className="hidden lg:block" />

      {/* Right */}
      <div className="ml-auto flex items-center gap-2">

        {/* Real Notifications */}
        <NotificationBell />

        {/* Back to Main Dashboard */}
        <button
          onClick={() => navigate('/')}
          title="All Companies"
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors border border-gray-200"
        >
          <LayoutGrid size={15} />
          <span className="hidden md:inline">All Companies</span>
        </button>

        {/* User dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(v => !v)}
            className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl hover:bg-gray-100 transition-colors"
          >
            {user?.photoURL ? (
              <img src={user.photoURL} alt="avatar" className="h-8 w-8 rounded-full object-cover ring-2 ring-gray-200" />
            ) : (
              <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center ring-2 ring-primary-200">
                <User size={16} className="text-primary-600" />
              </div>
            )}
            <div className="hidden sm:block text-left">
              <p className="text-sm font-semibold text-gray-800 leading-tight">
                {profile?.name || 'User'}
              </p>
              <p className="text-xs text-gray-400 leading-tight truncate max-w-[140px]">
                {user?.email}
              </p>
            </div>
            <ChevronDown size={14} className="text-gray-400 hidden sm:block" />
          </button>

          {/* Dropdown menu */}
          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
              <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-200 py-1 z-20">
                <div className="px-4 py-2.5 border-b border-gray-100">
                  <p className="text-xs font-semibold text-gray-800 truncate">{profile?.name}</p>
                  <p className="text-xs text-gray-400 truncate">{user?.email}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors"
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
