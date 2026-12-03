import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase/firebaseConfig'
import { getUserDoc } from '../firebase/firestore'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser]         = useState(null)   // Firebase Auth user
  const [profile, setProfile]   = useState(null)   // Firestore user doc
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser)
        try {
          const snap = await getUserDoc(firebaseUser.uid)
          setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null)
        } catch {
          setProfile(null)
        }
      } else {
        setUser(null)
        setProfile(null)
      }
      setLoading(false)
    })
    return unsub
  }, [])

  /** Refresh the Firestore profile (e.g. after company registration). */
  const refreshProfile = async () => {
    if (!user) return
    const snap = await getUserDoc(user.uid)
    setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null)
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
