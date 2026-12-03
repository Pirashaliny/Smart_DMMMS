import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, RefreshCw, LogOut, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { logout, resendVerification } from '../firebase/auth'
import { auth } from '../firebase/firebaseConfig'
import toast from 'react-hot-toast'

export default function VerifyEmail() {
  const { user }   = useAuth()
  const navigate   = useNavigate()
  const [checking, setChecking]   = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown]   = useState(0)

  // Poll every 5 seconds to check if email is verified
  useEffect(() => {
    const interval = setInterval(async () => {
      await auth.currentUser?.reload()
      if (auth.currentUser?.emailVerified) {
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
    const t = setInterval(() => setCooldown(c => c - 1), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const handleResend = async () => {
    if (cooldown > 0) return
    setResending(true)
    try {
      await resendVerification()
      toast.success('Verification email sent!')
      setCooldown(60) // 60 second cooldown
    } catch (err) {
      toast.error(err.message || 'Failed to send email.')
    } finally {
      setResending(false)
    }
  }

  const handleCheckNow = async () => {
    setChecking(true)
    try {
      await auth.currentUser?.reload()
      if (auth.currentUser?.emailVerified) {
        toast.success('Email verified! Welcome 🎉')
        navigate('/')
      } else {
        toast.error('Email not verified yet. Please check your inbox.')
      }
    } finally {
      setChecking(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-blue-100 px-4">
      <div className="w-full max-w-md">
        <div className="card shadow-lg text-center">

          {/* Icon */}
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-2xl bg-primary-100 mx-auto mb-5">
            <Mail size={30} className="text-primary-600" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">Verify your email</h1>
          <p className="text-gray-500 text-sm mb-1">
            We sent a verification link to:
          </p>
          <p className="font-semibold text-gray-800 text-sm mb-6 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 inline-block">
            {user?.email}
          </p>

          <p className="text-gray-400 text-xs mb-6">
            Click the link in the email to verify your account. This page will update automatically once verified.
          </p>

          {/* Actions */}
          <div className="space-y-3">
            <button
              onClick={handleCheckNow}
              disabled={checking}
              className="btn-primary w-full flex items-center justify-center gap-2 py-2.5"
            >
              <CheckCircle2 size={17} />
              {checking ? 'Checking…' : "I've verified — continue"}
            </button>

            <button
              onClick={handleResend}
              disabled={resending || cooldown > 0}
              className="btn-secondary w-full flex items-center justify-center gap-2 py-2.5"
            >
              <RefreshCw size={15} className={resending ? 'animate-spin' : ''} />
              {cooldown > 0
                ? `Resend in ${cooldown}s`
                : resending ? 'Sending…' : 'Resend verification email'}
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 text-sm text-gray-400 hover:text-red-500 transition-colors"
            >
              <LogOut size={15} />
              Sign out
            </button>
          </div>

          <p className="text-xs text-gray-400 mt-6">
            Check spam/junk folder if you don't see the email.
          </p>
        </div>
      </div>
    </div>
  )
}
