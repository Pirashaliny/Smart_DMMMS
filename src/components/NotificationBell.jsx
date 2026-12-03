import { useState, useRef, useEffect } from 'react'
import { Bell, CheckCheck, Info, CheckCircle2, XCircle, AlertTriangle, ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useNotifications } from '../hooks/useNotifications'
import { formatDistanceToNow } from 'date-fns'

const TYPE_STYLES = {
  success: {
    icon: CheckCircle2,
    color: 'text-green-500',
    bg:    'bg-green-50',
    dot:   'bg-green-500',
  },
  error: {
    icon: XCircle,
    color: 'text-red-500',
    bg:    'bg-red-50',
    dot:   'bg-red-500',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-yellow-500',
    bg:    'bg-yellow-50',
    dot:   'bg-yellow-500',
  },
  info: {
    icon: Info,
    color: 'text-blue-500',
    bg:    'bg-blue-50',
    dot:   'bg-blue-500',
  },
}

export default function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const ref             = useRef(null)
  const navigate        = useNavigate()

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleClick = async (notif) => {
    if (!notif.read) await markAsRead(notif.id)
    if (notif.link) {
      setOpen(false)
      navigate(notif.link)
    }
  }

  const timeAgo = (ts) => {
    if (!ts?.seconds) return ''
    try {
      return formatDistanceToNow(new Date(ts.seconds * 1000), { addSuffix: true })
    } catch { return '' }
  }

  return (
    <div className="relative" ref={ref}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(v => !v)}
        className="relative p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 h-4 w-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-200 z-50 overflow-hidden">

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-800 text-sm">Notifications</h3>
              {unreadCount > 0 && (
                <span className="bg-red-100 text-red-600 text-xs font-bold px-1.5 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-800 font-medium"
              >
                <CheckCheck size={13} /> Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
            {notifications.length === 0 ? (
              <div className="py-10 text-center">
                <Bell size={28} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No notifications yet</p>
              </div>
            ) : (
              notifications.slice(0, 20).map((notif) => {
                const style = TYPE_STYLES[notif.type] || TYPE_STYLES.info
                const Icon  = style.icon
                return (
                  <div
                    key={notif.id}
                    onClick={() => handleClick(notif)}
                    className={`flex gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      notif.read ? 'hover:bg-gray-50' : 'bg-blue-50/50 hover:bg-blue-50'
                    }`}
                  >
                    {/* Icon */}
                    <div className={`h-8 w-8 rounded-lg ${style.bg} flex items-center justify-center shrink-0 mt-0.5`}>
                      <Icon size={15} className={style.color} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-medium leading-tight ${notif.read ? 'text-gray-700' : 'text-gray-900'}`}>
                          {notif.title}
                        </p>
                        {!notif.read && (
                          <span className={`h-2 w-2 rounded-full ${style.dot} shrink-0 mt-1`} />
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{notif.message}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-gray-400">{timeAgo(notif.createdAt)}</p>
                        {notif.link && (
                          <span className="flex items-center gap-0.5 text-xs text-primary-500">
                            <ExternalLink size={10} /> View
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t border-gray-100 px-4 py-2.5 text-center">
              <p className="text-xs text-gray-400">Showing last {Math.min(notifications.length, 20)} notifications</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
