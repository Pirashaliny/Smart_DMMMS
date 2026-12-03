import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { createCompany } from '../firebase/firestore'
import { sendWelcomeEmail } from '../utils/emailService'
import CompanyForm from '../components/CompanyForm'

export default function CompanyRegister() {
  const { user, profile, refreshProfile } = useAuth()
  const { refreshCompany } = useCompany()
  const navigate = useNavigate()

  const handleSubmit = async (form) => {
    try {
      await createCompany(user.uid, {
        name:            form.name,
        industry:        form.industry,
        city:            form.city,
        whatsappNumber:  form.whatsappNumber,
        languages:       form.languages,
        brandVoice:      form.brandVoice,
        description:     form.description,
        products:        form.products,
        audience:        form.audience,
        logoURL:         null,
      })

      await refreshProfile()
      await refreshCompany()

      // Send welcome email
      try {
        await sendWelcomeEmail(
          { name: form.name, email: user.email, industry: form.industry },
          profile?.name || user?.displayName || 'there',
        )
      } catch { /* don't block on email failure */ }

      toast.success('Company created! Welcome to SMARTMARK 🎉')
      window.location.href = '/dashboard'
    } catch (err) {
      toast.error(err.message || 'Failed to create company.')
      throw err
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <p className="text-xl font-bold">
            SMART<span className="text-primary-600">MARK</span>
          </p>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            Tell us about the business
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            The AI uses this to write posts that sound like you. You can change it later.
          </p>
        </div>

        <div className="card">
          <CompanyForm
            submitLabel="Create company"
            onSubmit={handleSubmit}
          />
        </div>
      </div>
    </div>
  )
}
