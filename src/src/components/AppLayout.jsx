import { useState } from 'react'
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom'
import { collection, limit, orderBy, query, updateDoc, doc } from 'firebase/firestore'
import {
  LayoutDashboard, PenSquare, CalendarDays, MessageCircle, Bot, Share2,
  Settings, Shield, LogOut, Menu, X, Bell, ChevronDown, Plus, Building2,
} from 'lucide-react'
import { db } from '../lib/firebase'
import { useAuth } from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { useLiveQuery } from '../lib/hooks'
import { fmtAgo } from '../lib/format'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/posts/new', label: 'Create post', icon: PenSquare },
  { to: '/posts', label: 'Posts & calendar', icon: CalendarDays, end: true },
  { to: '/leads', label: 'WhatsApp leads', icon: MessageCircle },
  { to: '/auto-replies', label: 'Auto-replies', icon: Bot },
  { to: '/channels', label: 'Channels', icon: Share2 },
  { to: '/settings', label: 'Settings', icon: Settings },
]

function CompanySwitcher() {
  const { company, companies, memberships, switchCompany } = useCompany()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm hover:bg-gray-50">
        <Building2 size={15} className="text-gray-400" />
        <span className="font-medium max-w-[160px] truncate">{company?.name}</span>
        <ChevronDown size={14} className="text-gray-400" />
      </button>
      {open && (
        <div className="absolute left-0 mt-2 w-64 rounded-xl border border-gray-200 bg-white shadow-lg z-50 py-1" onMouseLeave={() => setOpen(false)}>
          {memberships.map((m) => (
            <button key={m.companyId} onClick={() => { switchCompany(m.companyId); setOpen(false); navigate('/dashboard') }}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${m.companyId === company?.id ? 'font-semibold text-primary-700' : ''}`}>
              {companies[m.companyId]?.name || '…'} <span className="text-xs text-gray-400 ml-1">{m.role}</span>
            </button>
          ))}
          <Link to="/companies/new" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm text-primary-700 border-t border-gray-100 hover:bg-gray-50">
            <Plus size={14} /> Add company
          </Link>
        </div>
      )}
    </div>
  )
}

function Notifications() {
  const { companyId } = useCompany()
  const [open, setOpen] = useState(false)
  const { data } = useLiveQuery(
    companyId ? query(collection(db, 'companies', companyId, 'notifications'), orderBy('createdAt', 'desc'), limit(20)) : null,
    companyId,
  )
  const unread = data.filter((n) => !n.read)
  const markAll = () => unread.forEach((n) => updateDoc(doc(db, 'companies', companyId, 'notifications', n.id), { read: true }))
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative p-2 rounded-lg hover:bg-gray-100" aria-label="Notifications">
        <Bell size={18} />
        {unread.length > 0 && <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-red-500 text-[10px] text-white flex items-center justify-center">{unread.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-gray-200 bg-white shadow-lg z-50">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
            <span className="text-sm font-semibold">Notifications</span>
            {unread.length > 0 && <button onClick={markAll} className="text-xs text-primary-700">Mark all read</button>}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {data.length === 0 && <p className="text-sm text-gray-400 p-4">Nothing yet.</p>}
            {data.map((n) => (
              <Link key={n.id} to={n.link || '#'} onClick={() => setOpen(false)} className={`block px-4 py-3 border-b border-gray-50 hover:bg-gray-50 ${n.read ? '' : 'bg-primary-50/50'}`}>
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-gray-500 mt-0.5">{n.message}</p>
                <p className="text-[11px] text-gray-400 mt-1">{fmtAgo(n.createdAt)}</p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AppLayout() {
  const { logout, isAdmin, user } = useAuth()
  const [open, setOpen] = useState(false)
  const nav = isAdmin ? [...NAV, { to: '/admin', label: 'Platform admin', icon: Shield }] : NAV

  return (
    <div className="min-h-screen flex bg-gray-50">
      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 bg-gray-900 text-white flex flex-col transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
          <span className="text-lg font-bold tracking-tight">SMART<span className="text-primary-400">MARK</span></span>
          <button className="lg:hidden" onClick={() => setOpen(false)}><X size={18} /></button>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-primary-600 text-white' : 'text-gray-300 hover:bg-gray-800'}`}>
              <Icon size={17} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-3 py-4 border-t border-gray-800">
          <p className="px-3 text-xs text-gray-400 truncate mb-2">{user?.email}</p>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-gray-800">
            <LogOut size={17} /> Log out
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-3 bg-white border-b border-gray-200 px-4 py-2.5">
          <button className="lg:hidden p-1" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={20} /></button>
          <CompanySwitcher />
          <div className="flex-1" />
          <Notifications />
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
