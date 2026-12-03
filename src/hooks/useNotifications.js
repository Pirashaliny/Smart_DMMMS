import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useCompany } from './useCompany'

export function useNotifications() {
  const { company } = useCompany()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount]   = useState(0)

  const fetchNotifications = useCallback(async () => {
    if (!company?.id) return
    const { data } = await supabase
      .from('notifications')
      .select('id, type, title, message, link, read, created_at')
      .eq('company_id', company.id)
      .order('created_at', { ascending: false })
      .limit(50)
    const items = (data || []).map((n) => ({
      id: n.id, type: n.type, title: n.title, message: n.message,
      link: n.link, read: n.read,
      createdAt: n.created_at ? { seconds: new Date(n.created_at).getTime() / 1000 } : null,
    }))
    setNotifications(items)
    setUnreadCount(items.filter((n) => !n.read).length)
  }, [company?.id])

  useEffect(() => {
    fetchNotifications()
    // Poll — no realtime listener needed for v1
    const interval = setInterval(fetchNotifications, 15000)
    return () => clearInterval(interval)
  }, [fetchNotifications])

  const markAsRead = async (notifId) => {
    await supabase.from('notifications').update({ read: true }).eq('id', notifId)
    fetchNotifications()
  }

  const markAllAsRead = async () => {
    if (!notifications.length || !company?.id) return
    await supabase.from('notifications').update({ read: true })
      .eq('company_id', company.id).eq('read', false)
    fetchNotifications()
  }

  return { notifications, unreadCount, markAsRead, markAllAsRead }
}
