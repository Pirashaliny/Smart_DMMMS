import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Sparkles, CalendarClock, MessageCircle, TrendingUp } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { errorMessage } from '../../lib/api'
import { Field, Spinner } from '../../components/ui'

import LogoImg from '../../../assets/Logo-full.png'
import LoginBg from '../../../assets/login-bg.png'

const FEATURES = [
  { title: 'AI Captions', desc: 'Create posts in Tamil, Sinhala & English', icon: Sparkles, color: 'bg-gradient-to-br from-violet-500 to-fuchsia-500' },
  { title: 'Social Scheduling', desc: 'Publish to Facebook & Instagram', icon: CalendarClock, color: 'bg-gradient-to-br from-blue-500 to-indigo-500' },
  { title: 'WhatsApp Automation', desc: 'Auto-reply and capture every lead', icon: MessageCircle, color: 'bg-gradient-to-br from-emerald-500 to-green-600' },
  { title: 'Sales Tracking', desc: 'See which post brought orders & revenue', icon: TrendingUp, color: 'bg-gradient-to-br from-amber-500 to-orange-600' },
]

const FeatureCard = ({ color, title, desc, icon: Icon }) => (
  <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-xl shadow-[0_8px_32px_rgba(15,23,42,0.35),inset_0_1px_0_rgba(255,255,255,0.25)]">
    <div className={`w-11 h-11 rounded-xl grid place-items-center shadow-lg flex-none ring-1 ring-white/20 ${color}`}>
      <Icon size={26} strokeWidth={2.1} className="text-white" />
    </div>
    <div>
      <strong className="text-white text-sm font-bold leading-tight">{title}</strong>
      <p className="text-[#cbd5e1] text-[12px] mt-[1px] leading-snug">{desc}</p>
    </div>
  </div>
)

function Shell({ title, subtitle, children }) {
  return (
    <div className="h-[100vh] relative overflow-hidden bg-cover bg-center lg:flex lg:flex-row" style={{ backgroundImage: `url(${LoginBg})` }}>
      {/* Left: dark hero marketing side */}
      <div className="hidden lg:flex flex-col items-center justify-center p-8 relative z-10 lg:w-1/2">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] -translate-x-1/4 -translate-y-1/4 rounded-full bg-gradient-to-tr from-fuchsia-500/40 via-purple-600/20 to-blue-600/10 blur-[120px]" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] translate-x-1/4 translate-y-1/3 rounded-full bg-gradient-to-bl from-blue-500/30 via-indigo-600/15 to-transparent blur-[100px]" />
        </div>
        <div className="flex flex-col items-center mb-8">
          <div className="relative">
            <div className="absolute inset-0 -z-10 blur-2xl bg-gradient-to-r from-fuchsia-500/50 to-blue-500/40 rounded-full" />
            <img src={LogoImg} alt="BPOST2LEAD" className="relative h-28 w-auto drop-shadow-[0_6px_20px_rgba(255,255,255,0.45)]" />
          </div>
          <div className="text-[#cbd5e1] text-xs mt-1 whitespace-nowrap">AI-Powered Social Selling</div>
        </div>
        <div className="max-w-[560px] text-center space-y-6">
          <h1 className="text-[clamp(28px,5vw,44px)] leading-[1.02] tracking-[-1.2px] font-black text-white mb-2">
            Turn Every Post Into a <span className="relative">Customer</span>
          </h1>
          <p className="text-[#cbd5e1] text-sm leading-relaxed mb-6 max-w-[480px] mx-auto">
            Create AI posts, publish to Facebook &amp; Instagram, capture WhatsApp orders, and track real sales — all in one place.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} color={f.color} title={f.title} desc={f.desc} icon={f.icon} />
            ))}
          </div>
        </div>
      </div>

      {/* Right: white glass auth card */}
      <div className="flex items-center justify-center min-h-[100vh] px-6 py-4 relative z-10 lg:w-1/2">
        <div className="relative w-full max-w-[400px] rounded-[28px] p-[1px] bg-gradient-to-b from-white/70 via-white/20 to-white/5 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.55)] animate-fade-in">
          <div className="relative rounded-[27px] bg-white/70 backdrop-blur-2xl border border-white/60 px-7 py-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-8px_24px_rgba(255,255,255,0.25)]">
            <div className="flex flex-col items-center mb-4">
              <img src={LogoImg} alt="BPOST2LEAD" className="h-16 w-auto mb-1 drop-shadow-sm" />
              <small className="text-[#334155] text-[11px] font-medium text-center">AI-Powered Social Selling Platform</small>
            </div>
            <h2 className="text-[21px] font-extrabold tracking-tight text-[#0f172a] mb-1">{title} <span className="text-[#c026d3]">👋</span></h2>
            {subtitle && <p className="text-[#64748b] text-[13px] mb-5">{subtitle}</p>}
            <div className="space-y-4">{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Login() {
  const { login, user, loading } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  if (loading) return <Spinner full />
  if (user) return <Navigate to={location.state?.from || '/dashboard'} replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await login(form.email.trim(), form.password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell title="Welcome back" subtitle="Log in to your account to continue">
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email">
          <div className="relative mt-1">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-lg bg-white/40 backdrop-blur-md border border-white/60 grid place-items-center text-[#475569] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m4 7 8 6 8-6" />
              </svg>
            </span>
            <input className="input-field glass-field pl-12 pr-4" type="email" required placeholder="Enter your email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
        </Field>
        <Field label="Password">
          <div className="relative mt-1 flex items-center gap-[2px]">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-lg bg-white/40 backdrop-blur-md border border-white/60 grid place-items-center text-[#475569] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
              </svg>
            </span>
            <input
              className="input-field glass-field pl-12 pr-11"
              type={showPassword ? 'text' : 'password'}
              required
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <button
              type="button"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/40 backdrop-blur-md border border-white/60 grid place-items-center text-[#475569] hover:bg-white/60 transition-colors duration-200"
              aria-label="Show password"
              onClick={() => setShowPassword((p) => !p)}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>
          </div>
        </Field>
        <div className="flex items-center justify-between mt-[-2px]">
          <label className="flex items-center gap-2 cursor-pointer text-sm text-[#475569] select-none">
            <input type="checkbox" className="w-4 h-4 rounded accent-indigo-600" /> Remember me
          </label>
          <a href="#" className="text-[#c026d3] font-medium text-sm hover:underline">Forgot password?</a>
        </div>
        <button className="btn-login w-full" disabled={busy} type="submit">
          <span className="text-[20px] mr-[10px] -translate-y-[1px]">→</span>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <div className="flex items-center gap-4 text-[#475569] text-sm font-medium my-6">
          <div className="h-[1px] bg-[#e2e8f0] flex-1" />
          <span>or</span>
          <div className="h-[1px] bg-[#e2e8f0] flex-1" />
        </div>
        <button className="btn-google w-full" type="button">
          <svg className="mr-[10px]" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z" />
            <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.6.27-3.14.77-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
          </svg>
          Continue with Google
        </button>
        <div className="text-center text-[#64748b] text-sm mt-6">
          Don&#39;t have an account?{' '}
          <Link to="/register" className="text-[#c026d3] font-medium ml-[2px] hover:underline">Create account</Link>
        </div>
      </form>
    </Shell>
  )
}

function Register() {
  const { register, user } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (e) => {
    e.preventDefault()
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters.')
    setBusy(true)
    try {
      await register(form.name.trim(), form.email.trim(), form.password)
      navigate('/verify', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Shell title="Create account" subtitle="Join BPOST2LEAD today">
      <form onSubmit={submit} className="space-y-5">
        <Field label="Your name">
          <input className="input-field glass-field mt-1" required placeholder="Enter your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input className="input-field glass-field mt-1" type="email" required placeholder="Enter your email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" hint="At least 8 characters">
          <input className="input-field glass-field mt-1" type="password" required placeholder="Enter your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn-login w-full" disabled={busy} type="submit">
          {busy ? 'Creating…' : 'Create account'}
        </button>
        <p className="mt-6 text-center text-sm text-[#64748b]">
          Already have an account?{' '}
          <Link to="/login" className="text-[#c026d3] font-medium ml-[2px] hover:underline">Log in</Link>
        </p>
      </form>
    </Shell>
  )
}

function VerifyEmail() {
  const { user, loading, refresh, resendVerification, logout } = useAuth()
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  if (loading) return <Spinner full />
  if (!user) return <Navigate to="/login" replace />
  if (user.emailVerified) return <Navigate to="/dashboard" replace />

  const check = async () => {
    setBusy(true)
    const u = await refresh()
    setBusy(false)
    if (u?.emailVerified) navigate('/dashboard', { replace: true })
    else toast.error('Not verified yet. Click the link in the email first.')
  }
  return (
    <Shell title="Verify your email" subtitle={`We sent a link to ${user.email}.`}>
      <div className="space-y-3">
        <button className="btn-login w-full" onClick={check} disabled={busy}>
          I have verified
        </button>
        <button className="btn-secondary w-full" onClick={() => resendVerification().then(() => toast.success('Email sent again.')).catch((e) => toast.error(errorMessage(e)))}>Resend email</button>
        <button className="text-sm text-[#64748b] w-full" onClick={logout}>Use another account</button>
      </div>
    </Shell>
  )
}

function ForgotPassword() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    try {
      await resetPassword(email.trim())
    } catch {
      /* do not reveal whether the account exists */
    }
    setSent(true)
  }
  return (
    <Shell title="Reset password" subtitle="We&#39;ll email you a reset link.">
      {sent ? (
        <p className="text-sm text-[#64748b]">If an account exists for {email}, a reset link is on its way.</p>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <Field label="Email">
            <input className="input-field glass-field mt-1" type="email" required placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <button className="btn-login w-full">Send reset link</button>
        </form>
      )}
      <p className="mt-8 text-sm"><Link to="/login" className="text-[#c026d3] font-medium ml-[2px] hover:underline">Back to login</Link></p>
    </Shell>
  )
}

export { Login, Register, VerifyEmail, ForgotPassword }
