import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Building2, Upload } from 'lucide-react'
import { useAuth }    from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { createCompany } from '../firebase/firestore'
import { uploadToCloudinary } from '../utils/cloudinary'
import { sendWelcomeEmail } from '../utils/emailService'

const INDUSTRIES = [
  'Technology', 'E-commerce', 'Healthcare', 'Education', 'Finance',
  'Real Estate', 'Food & Beverage', 'Fashion', 'Media & Entertainment',
  'Travel & Tourism', 'Automotive', 'Non-profit', 'Other',
]

export default function CompanyRegister() {
  const { user, refreshProfile } = useAuth()
  const { refreshCompany } = useCompany()
  const navigate = useNavigate()

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm()
  const [logoFile, setLogoFile]       = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [uploadPct, setUploadPct]     = useState(0)

  const onLogoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file.'); return }
    if (file.size > 5 * 1024 * 1024)    { toast.error('Logo must be under 5 MB.');     return }
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  const onSubmit = async (data) => {
    try {
      let logoURL = null
      if (logoFile) {
        logoURL = await uploadToCloudinary(
          logoFile,
          setUploadPct,
          'dmm-saas/logos',
        ).then(r => r.url)
      }

      await createCompany(user.uid, { ...data, logoURL })
      await refreshProfile()
      await refreshCompany()

      // Send welcome email to company business email
      try {
        await sendWelcomeEmail(
          { name: data.name, email: data.email, industry: data.industry },
          profile?.name || user?.displayName || 'there',
        )
      } catch (emailErr) {
        console.warn('Welcome email failed:', emailErr)
        // Don't block registration if email fails
      }

      toast.success('Company registered! Welcome email sent 📧')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err.message || 'Failed to register company.')
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Building2 size={24} className="text-primary-600" /> Register Your Company
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Set up your company profile to get started with social publishing.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5">
        {/* Logo */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Company Logo</label>
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden bg-gray-50">
              {logoPreview
                ? <img src={logoPreview} alt="logo" className="h-full w-full object-cover" />
                : <Upload size={24} className="text-gray-400" />
              }
            </div>
            <div>
              <label className="btn-secondary text-sm cursor-pointer">
                Choose file
                <input type="file" accept="image/*" className="hidden" onChange={onLogoChange} />
              </label>
              <p className="text-xs text-gray-400 mt-1">JPG, PNG or GIF · Max 5 MB</p>
              {uploadPct > 0 && uploadPct < 100 && (
                <p className="text-xs text-primary-600 mt-1">Uploading… {uploadPct}%</p>
              )}
            </div>
          </div>
        </div>

        {/* Company name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Company Name *</label>
          <input
            className="input-field"
            placeholder="Acme Corp"
            {...register('name', { required: 'Company name is required' })}
          />
          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
        </div>

        {/* Industry */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Industry *</label>
          <select
            className="input-field"
            {...register('industry', { required: 'Industry is required' })}
          >
            <option value="">Select industry…</option>
            {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
          {errors.industry && <p className="text-red-500 text-xs mt-1">{errors.industry.message}</p>}
        </div>

        {/* Email + Phone */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Business Email *</label>
            <input
              type="email"
              className="input-field"
              placeholder="hello@acme.com"
              {...register('email', { required: 'Email is required' })}
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
            <input
              className="input-field"
              placeholder="+1 555 000 0000"
              {...register('phone')}
            />
          </div>
        </div>

        {/* Website */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
          <input
            className="input-field"
            placeholder="https://acme.com"
            {...register('website')}
          />
        </div>

        {/* Address + Country */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <input className="input-field" placeholder="123 Main St" {...register('address')} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
            <input className="input-field" placeholder="United States" {...register('country')} />
          </div>
        </div>

        {/* Description / Brand Tone */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Brand Description / Tone</label>
          <textarea
            rows={3}
            className="input-field resize-none"
            placeholder="A short description of your brand voice and tone (optional)…"
            {...register('description')}
          />
        </div>

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
          {isSubmitting ? 'Saving…' : 'Register Company'}
        </button>
      </form>
    </div>
  )
}
