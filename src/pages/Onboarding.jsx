import { useNavigate, Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, errorMessage } from '../lib/api'
import { useCompany } from '../context/CompanyContext'
import { useAuth } from '../context/AuthContext'
import CompanyForm from '../components/CompanyForm'

export default function Onboarding() {
  const navigate = useNavigate()
  const { memberships } = useCompany()
  const { logout } = useAuth()

  const create = async (form) => {
    try {
      await api.createCompany(form)
      toast.success('Company created. Your 14-day trial has started!')
      // Full reload so CompanyContext picks up new Firestore membership
      window.location.href = '/dashboard'
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <p className="text-xl font-bold">SMART<span className="text-primary-600">MARK</span></p>
          {memberships.length > 0
            ? <Link to="/dashboard" className="text-sm text-gray-500">Cancel</Link>
            : <button onClick={logout} className="text-sm text-gray-500">Log out</button>}
        </div>
        <div className="card">
          <h1 className="text-lg font-bold">Tell us about the business</h1>
          <p className="text-sm text-gray-500 mt-1 mb-6">The AI uses this to write posts that sound like you. You can change it later.</p>
          <CompanyForm submitLabel="Create company" onSubmit={create} />
        </div>
      </div>
    </div>
  )
}
