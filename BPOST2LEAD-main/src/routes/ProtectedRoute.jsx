import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingSpinner from '../components/LoadingSpinner'

export default function ProtectedRoute() {
  const { user, loading } = useAuth()

  if (loading) return <LoadingSpinner fullScreen />
  if (!user)   return <Navigate to="/login" replace />

  // Email/password users must verify their email before accessing the app
  const isEmailUser = user.providerData?.[0]?.providerId === 'password'
  if (isEmailUser && !user.emailVerified) {
    return <Navigate to="/verify-email" replace />
  }

  return <Outlet />
}
