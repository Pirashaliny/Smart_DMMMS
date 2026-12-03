import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut,
} from 'firebase/auth'
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebaseConfig'

const googleProvider = new GoogleAuthProvider()

/** Create a new user with email/password and persist a Firestore profile. */
export async function registerWithEmail(name, email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(user, { displayName: name })
  await sendEmailVerification(user)
  await createUserDocument(user, name)
  return user
}

/** Sign in with email/password. */
export async function loginWithEmail(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email, password)
  return user
}

/** Sign in / register with Google. */
export async function loginWithGoogle() {
  const { user } = await signInWithPopup(auth, googleProvider)
  const userRef = doc(db, 'users', user.uid)
  const snap = await getDoc(userRef)
  if (!snap.exists()) {
    await createUserDocument(user, user.displayName || 'User')
  }
  return user
}

/** Send a password-reset email. */
export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email)
}

/** Sign out the current user. */
export async function logout() {
  await signOut(auth)
}

/** Resend email verification to current user. */
export async function resendVerification() {
  if (auth.currentUser) {
    await sendEmailVerification(auth.currentUser)
  }
}

// ─── Internal helpers ────────────────────────────────────────────────────────

async function createUserDocument(user, name) {
  await setDoc(doc(db, 'users', user.uid), {
    name,
    email:      user.email,
    photoURL:   user.photoURL || null,
    companyId:  null,
    role:       'owner',
    createdAt:  serverTimestamp(),
  })
}
