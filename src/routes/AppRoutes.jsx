import { Routes, Route, Navigate } from 'react-router-dom'
import ProtectedRoute from './ProtectedRoute'
import AppLayout from '../components/AppLayout'

// Public pages
import Login    from '../pages/Login'
import Register from '../pages/Register'
import VerifyEmail from '../pages/VerifyEmail'
import MainDashboard from '../pages/MainDashboard'

// Protected pages
import Dashboard        from '../pages/Dashboard'
import CompanyRegister  from '../pages/CompanyRegister'
import CompanySettings  from '../pages/CompanySettings'
import ConnectSocial    from '../pages/ConnectSocial'
import CreatePost       from '../pages/CreatePost'
import Posts            from '../pages/Posts'
import WhatsAppAuto     from '../pages/WhatsAppAuto'
import SchedulePost     from '../pages/SchedulePost'

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/login"        element={<Login />} />
      <Route path="/register"     element={<Register />} />
      <Route path="/verify-email" element={<VerifyEmail />} />

      {/* Protected – Main Dashboard (no sidebar) */}
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<MainDashboard />} />
        <Route path="/company/register" element={<CompanyRegister />} />
      </Route>

      {/* Protected – wrapped in AppLayout (sidebar + navbar) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard"          element={<Dashboard />} />
          <Route path="/company/settings"   element={<CompanySettings />} />
          <Route path="/connect"            element={<ConnectSocial />} />
          <Route path="/posts/create"       element={<CreatePost />} />
          <Route path="/posts/schedule"     element={<SchedulePost />} />
          <Route path="/posts"              element={<Posts />} />
          <Route path="/whatsapp"           element={<WhatsAppAuto />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
