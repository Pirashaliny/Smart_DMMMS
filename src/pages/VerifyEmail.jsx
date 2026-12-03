import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, RefreshCw, LogOut, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { logout, resendVerification, reloadCurrentUser } from '../firebase/auth'
import toast from 'react-hot-toast'

export default function VerifyEmail() {
  const { user }   = useAuth()
  const navigate   = useNavigate()
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown]   = useState(0)

  // Poll every 5 seconds to check if email is verified
  useEffect(() => {
    const interval = setInterval(async () => {
      const fresh = await reloadCurrentUser()
      if (fresh?.emailVerified) {
        clearInterval(interval)
        toast.success('Email verified! Welcome 🎉')
        navigate('/')
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [navigate])

  // Cooldown timer for resend button
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown((c) => c - 1), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const handleResend = async () => {
    if (cooldown > 0) return
    setResending(true)
    try {
      await resendVerification()
      toast.success('Verification email sent!')
      setCooldown(60)
    } catch (err) {
      toast.error(err.message || 'Failed to send email.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-blue-100 px-4">
      <div className="w-full max-w-md">
        <div className="card shadow-lg text-center py-10 px-8">
          <div className="h-16 w-16 rounded-full bg-primary-50 flex items-center justify-center mx-auto mb-6">
            <Mail size={30} className="text-primary-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Verify your email</h1>
          <p className="text-sm text-gray-500 mt-2">
            We sent a confirmation link to{' '}
            <span className="font-medium text-gray-700">{user?.email}</span>.
            Click it to activate your account.
          </p>
          <p className="text-xs text-gray-400 mt-4 flex items-center justify-center gap-1">
            <CheckCircle2 size={12} /> This page checks automatically every 5 seconds.
          </p>
          <div className="flex flex-col gap-2 mt-8">
            <button
              onClick={handleResend}
              disabled={resending || cooldown > 0}
              className="btn-primary flex items-center justify-center gap-2"
            >
              <RefreshCw size={15} className={resending ? 'animate-spin' : ''} />
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend verification email'}
            </button>
            <button
              onClick={() => logout().then(() => navigate('/login'))}
              className="btn-secondary flex items-center justify-center gap-2"
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
