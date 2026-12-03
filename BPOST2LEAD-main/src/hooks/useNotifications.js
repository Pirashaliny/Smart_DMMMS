import { useState, useEffect } from 'react'
import {
  collection, query, where, orderBy,
  onSnapshot, updateDoc, doc, writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/firebaseConfig'
import { useCompany } from './useCompany'

export function useNotifications() {
  const { company }             = useCompany()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount]     = useState(0)

  useEffect(() => {
    if (!company?.id) return

    const q = query(
      collection(db, 'notifications'),
      where('companyId', '==', company.id),
      orderBy('createdAt', 'desc'),
    )

    const unsub = onSnapshot(q, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      setNotifications(items)
      setUnreadCount(items.filter(n => !n.read).length)
    })

    return unsub
  }, [company?.id])

  const markAsRead = async (notifId) => {
    await updateDoc(doc(db, 'notifications', notifId), { read: true })
  }

  const markAllAsRead = async () => {
    if (!notifications.length) return
    const batch = writeBatch(db)
    notifications
      .filter(n => !n.read)
      .forEach(n => batch.update(doc(db, 'notifications', n.id), { read: true }))
    await batch.commit()
  }

  return { notifications, unreadCount, markAsRead, markAllAsRead }
}
