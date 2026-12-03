import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAdmin, RequireAuth, RequireCompany } from './components/Guards'
import AppLayout from './components/AppLayout'
import { ForgotPassword, Login, Register, VerifyEmail } from './pages/auth/AuthPages'
import Onboarding from './pages/Onboarding'
import Dashboard from './pages/Dashboard'
import Composer from './pages/Composer'
import Posts from './pages/Posts'
import Leads from './pages/Leads'
import AutoReplies from './pages/AutoReplies'
import Channels from './pages/Channels'
import Settings from './pages/Settings'
import Admin from './pages/Admin'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot" element={<ForgotPassword />} />
      <Route path="/verify" element={<VerifyEmail />} />

      <Route element={<RequireAuth />}>
        <Route path="/companies/new" element={<Onboarding />} />
        <Route element={<RequireCompany />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/posts" element={<Posts />} />
            <Route path="/posts/new" element={<Composer />} />
            <Route path="/posts/:id" element={<Composer />} />
            <Route path="/leads" element={<Leads />} />
            <Route path="/auto-replies" element={<AutoReplies />} />
            <Route path="/channels" element={<Channels />} />
            <Route path="/settings" element={<Settings />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<Admin />} />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
