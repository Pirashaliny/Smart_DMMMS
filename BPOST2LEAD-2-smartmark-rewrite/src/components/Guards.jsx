import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { Spinner } from './ui'

/** Logged in + email verified. */
export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner full />
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!user.emailVerified) return <Navigate to="/verify" replace />
  return <Outlet />
}

/** Has at least one company; otherwise go to onboarding. */
export function RequireCompany() {
  const { loading, company, memberships } = useCompany()
  if (loading) return <Spinner full />
  if (!memberships.length) return <Navigate to="/companies/new" replace />
  if (!company) return <Spinner full />
  return <Outlet />
}

export function RequireAdmin() {
  const { isAdmin, loading } = useAuth()
  if (loading) return <Spinner full />
  return isAdmin ? <Outlet /> : <Navigate to="/dashboard" replace />
}
