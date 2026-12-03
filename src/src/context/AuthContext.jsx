import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import {
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, sendEmailVerification, sendPasswordResetEmail, signOut,
} from 'firebase/auth'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from '../lib/firebase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    setUser(u)
    if (u) {
      const token = await u.getIdTokenResult()
      setIsAdmin(token.claims.admin === true)
    } else {
      setIsAdmin(false)
    }
    setLoading(false)
  }), [])

  const register = async (name, email, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    await updateProfile(cred.user, { displayName: name })
    await setDoc(doc(db, 'users', cred.user.uid), { name, email, activeCompanyId: null, createdAt: serverTimestamp() })
    await sendEmailVerification(cred.user)
    return cred.user
  }

  /** Re-checks email verification and refreshes the ID token so callables see email_verified. */
  const refresh = useCallback(async () => {
    if (!auth.currentUser) return null
    await auth.currentUser.reload()
    await auth.currentUser.getIdToken(true)
    setUser({ ...auth.currentUser })
    return auth.currentUser
  }, [])

  const value = {
    user, isAdmin, loading, refresh, register,
    login: (email, password) => signInWithEmailAndPassword(auth, email, password),
    logout: () => signOut(auth),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    resendVerification: () => sendEmailVerification(auth.currentUser),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
