import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { collectionGroup, doc, getDoc, onSnapshot, query, setDoc, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { useAuth } from './AuthContext'
import { atLeast } from '../lib/constants'

const CompanyContext = createContext(null)

/**
 * Companies the user belongs to (via members/{uid} docs) and the active one.
 * The active company is a UI preference stored in users/{uid}.activeCompanyId;
 * security comes from membership, enforced by rules and functions.
 */
export function CompanyProvider({ children }) {
  const { user } = useAuth()
  const [memberships, setMemberships] = useState(null) // [{companyId, role}]
  const [companies, setCompanies] = useState({})       // id → company
  const [activeId, setActiveId] = useState(null)
  const [company, setCompany] = useState(null)

  // My memberships.
  useEffect(() => {
    if (!user) { setMemberships(null); return undefined }
    const q = query(collectionGroup(db, 'members'), where('uid', '==', user.uid))
    return onSnapshot(q, (snap) => {
      setMemberships(snap.docs.map((d) => ({ companyId: d.ref.parent.parent.id, role: d.data().role })))
    }, () => setMemberships([]))
  }, [user])

  // Names for the switcher.
  useEffect(() => {
    if (!memberships) return
    Promise.all(memberships.map((m) => getDoc(doc(db, 'companies', m.companyId)))).then((snaps) => {
      setCompanies(Object.fromEntries(snaps.filter((s) => s.exists()).map((s) => [s.id, { id: s.id, ...s.data() }])))
    })
  }, [memberships])

  // Active company preference.
  useEffect(() => {
    if (!user) { setActiveId(null); return undefined }
    return onSnapshot(doc(db, 'users', user.uid), (s) => setActiveId(s.data()?.activeCompanyId || null))
  }, [user])

  const resolvedId = useMemo(() => {
    if (!memberships) return null
    if (activeId && memberships.some((m) => m.companyId === activeId)) return activeId
    return memberships[0]?.companyId || null
  }, [memberships, activeId])

  // Live active company document.
  useEffect(() => {
    if (!resolvedId) { setCompany(null); return undefined }
    return onSnapshot(doc(db, 'companies', resolvedId), (s) => setCompany(s.exists() ? { id: s.id, ...s.data() } : null))
  }, [resolvedId])

  const role = memberships?.find((m) => m.companyId === resolvedId)?.role || null

  const value = {
    loading: user ? memberships === null || (resolvedId && !company) : false,
    memberships: memberships || [],
    companies,
    company: company && company.id === resolvedId ? company : null,
    companyId: resolvedId,
    role,
    canEdit: atLeast(role, 'editor'),
    canAdmin: atLeast(role, 'admin'),
    switchCompany: (id) => setDoc(doc(db, 'users', user.uid), { activeCompanyId: id }, { merge: true }),
  }
  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCompany = () => useContext(CompanyContext)
