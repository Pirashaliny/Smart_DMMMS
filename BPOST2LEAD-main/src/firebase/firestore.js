/**
 * Thin helper wrappers around Firestore.
 * Components should prefer the custom hooks (usePosts, useCompany, etc.)
 * and call these helpers only for one-off operations.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore'
import { db } from './firebaseConfig'

// ─── Users ───────────────────────────────────────────────────────────────────

export const getUserDoc = (uid) => getDoc(doc(db, 'users', uid))

export const updateUserDoc = (uid, data) =>
  updateDoc(doc(db, 'users', uid), data)

// ─── Companies ───────────────────────────────────────────────────────────────

export const getCompany = (companyId) =>
  getDoc(doc(db, 'companies', companyId))

export const getCompaniesByIds = async (ids) => {
  if (!ids?.length) return []
  const snaps = await Promise.all(ids.map(id => getDoc(doc(db, 'companies', id))))
  return snaps.filter(s => s.exists()).map(s => ({ id: s.id, ...s.data() }))
}

export const getUserCompanies = async (uid) => {
  const snap = await getDocs(query(
    collection(db, 'companies'),
    where('ownerId', '==', uid),
  ))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export const switchActiveCompany = (uid, companyId) =>
  setDoc(doc(db, 'users', uid), { companyId: companyId || null }, { merge: true })

export const createCompany = async (ownerId, data) => {
  const ref = await addDoc(collection(db, 'companies'), {
    ...data,
    ownerId,
    createdAt: serverTimestamp(),
  })
  // Support multiple companies: store companyIds array + active companyId
  const userSnap = await getDoc(doc(db, 'users', ownerId))
  const existing = userSnap.exists() ? (userSnap.data().companyIds || []) : []
  await setDoc(doc(db, 'users', ownerId), {
    companyId:  ref.id,
    companyIds: [...existing, ref.id],
  }, { merge: true })
  return ref.id
}

export const updateCompany = (companyId, data) =>
  updateDoc(doc(db, 'companies', companyId), data)

export const deleteCompany = async (companyId, ownerId) => {
  await deleteDoc(doc(db, 'companies', companyId))
  // Remove from user's companyIds array
  const userSnap = await getDoc(doc(db, 'users', ownerId))
  if (userSnap.exists()) {
    const data = userSnap.data()
    const newIds = (data.companyIds || []).filter(id => id !== companyId)
    const newActive = data.companyId === companyId ? (newIds[0] || null) : data.companyId
    await setDoc(doc(db, 'users', ownerId), {
      companyIds: newIds,
      companyId:  newActive,
    }, { merge: true })
  }
}

// ─── Social Accounts ─────────────────────────────────────────────────────────

export const getSocialAccounts = (companyId) =>
  getDocs(query(
    collection(db, 'socialAccounts'),
    where('companyId', '==', companyId),
  ))

export const upsertSocialAccount = async (companyId, platform, data) => {
  // Use a deterministic ID so we don't create duplicates
  const id = `${companyId}_${platform}`
  await setDoc(doc(db, 'socialAccounts', id), {
    companyId,
    platform,
    ...data,
    connectedAt: serverTimestamp(),
  }, { merge: true })
  return id
}

export const disconnectSocialAccount = (companyId, platform) =>
  updateDoc(doc(db, 'socialAccounts', `${companyId}_${platform}`), {
    status: 'disconnected',
  })

// ─── Posts ───────────────────────────────────────────────────────────────────

export const getPosts = (companyId) =>
  getDocs(query(
    collection(db, 'posts'),
    where('companyId', '==', companyId),
    orderBy('createdAt', 'desc'),
  ))

export const createPost = (data) =>
  addDoc(collection(db, 'posts'), {
    ...data,
    createdAt: serverTimestamp(),
  })

export const updatePost = (postId, data) =>
  updateDoc(doc(db, 'posts', postId), data)

export const deletePost = (postId) =>
  deleteDoc(doc(db, 'posts', postId))

// ─── WhatsApp Rules ──────────────────────────────────────────────────────────

export const getWhatsappRules = (companyId) =>
  getDocs(query(
    collection(db, 'whatsappRules'),
    where('companyId', '==', companyId),
  ))

export const createWhatsappRule = (data) =>
  addDoc(collection(db, 'whatsappRules'), { ...data, createdAt: serverTimestamp() })

export const updateWhatsappRule = (ruleId, data) =>
  updateDoc(doc(db, 'whatsappRules', ruleId), data)

export const deleteWhatsappRule = (ruleId) =>
  deleteDoc(doc(db, 'whatsappRules', ruleId))

// ─── Activity Logs ───────────────────────────────────────────────────────────

export const getActivityLogs = (companyId) =>
  getDocs(query(
    collection(db, 'activityLogs'),
    where('companyId', '==', companyId),
    orderBy('createdAt', 'desc'),
  ))

// ─── Notifications ────────────────────────────────────────────────────────────

export const createNotification = (companyId, { type, title, message, link = null }) =>
  addDoc(collection(db, 'notifications'), {
    companyId,
    type,    // 'success' | 'error' | 'info' | 'warning'
    title,
    message,
    link,
    read:      false,
    createdAt: serverTimestamp(),
  })
