import { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { getCompany } from '../firebase/firestore'

const CompanyContext = createContext(null)

export function CompanyProvider({ children }) {
  const { profile } = useAuth()
  const [company, setCompany]   = useState(null)
  const [loading, setLoading]   = useState(false)

  useEffect(() => {
    if (!profile?.companyId) {
      setCompany(null)
      return
    }
    setLoading(true)
    getCompany(profile.companyId)
      .then((snap) => {
        setCompany(snap.exists() ? { id: snap.id, ...snap.data() } : null)
      })
      .finally(() => setLoading(false))
  }, [profile?.companyId])

  const refreshCompany = async () => {
    if (!profile?.companyId) return
    const snap = await getCompany(profile.companyId)
    setCompany(snap.exists() ? { id: snap.id, ...snap.data() } : null)
  }

  return (
    <CompanyContext.Provider value={{ company, loading, refreshCompany }}>
      {children}
    </CompanyContext.Provider>
  )
}

export const useCompany = () => useContext(CompanyContext)
