import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged } from '../firebase/auth'
import { getUserDoc } from '../firebase/firestore'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)   // Supabase auth user (shaped)
  const [profile, setProfile] = useState(null)   // users-table row
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthStateChanged(async (shapedUser) => {
      setUser(shapedUser)
      if (shapedUser) {
        try {
          const snap = await getUserDoc(shapedUser.uid)
          setProfile(snap.exists() ? snap.data() : null)
        } catch {
          setProfile(null)
        }
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
    return unsub
  }, [])

  /** Refresh the users-table profile (e.g. after company registration). */
  const refreshProfile = async () => {
    if (!user) return
    const snap = await getUserDoc(user.uid)
    setProfile(snap.exists() ? snap.data() : null)
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
