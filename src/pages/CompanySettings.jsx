import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Building2, Upload, Save, Pencil } from 'lucide-react'
import { useAuth }    from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { updateCompany } from '../firebase/firestore'
import { uploadToCloudinary } from '../utils/cloudinary'
import LoadingSpinner from '../components/LoadingSpinner'

const INDUSTRIES = [
  'Technology', 'E-commerce', 'Healthcare', 'Education', 'Finance',
  'Real Estate', 'Food & Beverage', 'Fashion', 'Media & Entertainment',
  'Travel & Tourism', 'Automotive', 'Non-profit', 'Other',
]

export default function CompanySettings() {
  const { user }                    = useAuth()
  const { company, refreshCompany } = useCompany()
  const [editing, setEditing]       = useState(false)
  const [logoFile, setLogoFile]     = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [uploadPct, setUploadPct]   = useState(0)

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm()

  // Populate form when company loads
  useEffect(() => {
    if (company) {
      reset({
        name:        company.name        || '',
        industry:    company.industry    || '',
        email:       company.email       || '',
        phone:       company.phone       || '',
        website:     company.website     || '',
        address:     company.address     || '',
        country:     company.country     || '',
        description: company.description || '',
      })
      setLogoPreview(company.logoURL || null)
    }
  }, [company, reset])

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
      let logoURL = company.logoURL || null
      if (logoFile) {
        logoURL = await uploadToCloudinary(logoFile, setUploadPct, 'dmm-saas/logos').then(r => r.url)
      }
      await updateCompany(company.id, { ...data, logoURL })
      await refreshCompany()
      toast.success('Company details updated!')
      setEditing(false)
      setLogoFile(null)
      setUploadPct(0)
    } catch (err) {
      toast.error(err.message || 'Update failed.')
    }
  }

  if (!company) return <LoadingSpinner />

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 size={22} className="text-primary-600" />
          <h1 className="text-2xl font-bold text-gray-900">Company Profile</h1>
        </div>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <Pencil size={15} /> Edit
          </button>
        )}
      </div>

      <div className="card space-y-5">
        {/* Logo */}
        <div className="flex items-center gap-5">
          <div className="h-20 w-20 rounded-xl border-2 border-gray-200 overflow-hidden bg-gray-50 flex items-center justify-center shrink-0">
            {logoPreview
              ? <img src={logoPreview} alt="logo" className="h-full w-full object-cover" />
              : <Building2 size={28} className="text-gray-300" />
            }
          </div>
          {editing && (
            <div>
              <label className="btn-secondary text-sm cursor-pointer">
                <Upload size={14} className="inline mr-1.5" />
                Change Logo
                <input type="file" accept="image/*" className="hidden" onChange={onLogoChange} />
              </label>
              <p className="text-xs text-gray-400 mt-1">JPG, PNG or GIF · Max 5 MB</p>
              {uploadPct > 0 && uploadPct < 100 && (
                <p className="text-xs text-primary-600 mt-1">Uploading… {uploadPct}%</p>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

          {/* Company name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Company Name</label>
            {editing
              ? <input className="input-field" {...register('name', { required: true })} />
              : <p className="text-gray-900 font-medium">{company.name}</p>
            }
          </div>

          {/* Industry */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
            {editing
              ? (
                <select className="input-field" {...register('industry', { required: true })}>
                  <option value="">Select…</option>
                  {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                </select>
              )
              : <p className="text-gray-900">{company.industry}</p>
            }
          </div>

          {/* Email + Phone */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Business Email</label>
              {editing
                ? <input type="email" className="input-field" {...register('email')} />
                : <p className="text-gray-900">{company.email || '—'}</p>
              }
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              {editing
                ? <input className="input-field" {...register('phone')} />
                : <p className="text-gray-900">{company.phone || '—'}</p>
              }
            </div>
          </div>

          {/* Website */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
            {editing
              ? <input className="input-field" {...register('website')} />
              : <p className="text-gray-900">{company.website
                  ? <a href={company.website} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">{company.website}</a>
                  : '—'}
                </p>
            }
          </div>

          {/* Address + Country */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              {editing
                ? <input className="input-field" {...register('address')} />
                : <p className="text-gray-900">{company.address || '—'}</p>
              }
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
              {editing
                ? <input className="input-field" {...register('country')} />
                : <p className="text-gray-900">{company.country || '—'}</p>
              }
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Brand Description</label>
            {editing
              ? <textarea rows={3} className="input-field resize-none" {...register('description')} />
              : <p className="text-gray-900">{company.description || '—'}</p>
            }
          </div>

          {/* Action buttons */}
          {editing && (
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={isSubmitting} className="btn-primary flex items-center gap-2">
                <Save size={16} />
                {isSubmitting ? 'Saving…' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={() => { setEditing(false); reset(); setLogoFile(null); setLogoPreview(company.logoURL) }}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
