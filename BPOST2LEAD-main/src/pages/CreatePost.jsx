import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm, Controller } from 'react-hook-form'
import DatePicker from 'react-datepicker'
import 'react-datepicker/dist/react-datepicker.css'
import toast from 'react-hot-toast'
import { PlusCircle, Info } from 'lucide-react'
import { useAuth }    from '../context/AuthContext'
import { useCompany } from '../context/CompanyContext'
import { createPost } from '../firebase/firestore'
import { getSocialAccounts } from '../firebase/firestore'
import { createNotification } from '../firebase/firestore'
import { Timestamp } from 'firebase/firestore'
import MediaUploader from '../components/MediaUploader'
import LoadingSpinner from '../components/LoadingSpinner'

const PLATFORM_LIMITS = {
  facebook:  { caption: 63206 },
  instagram: { caption: 2200  },
  tiktok:    { caption: 2200  },
  youtube:   { caption: 5000  },
  linkedin:  { caption: 3000  },
  whatsapp:  { caption: 1024  },
}

export default function CreatePost() {
  const { user }    = useAuth()
  const { company } = useCompany()
  const navigate    = useNavigate()

  const { register, handleSubmit, control, watch, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { publishOption: 'now' },
  })

  const publishOption = watch('publishOption')
  const caption       = watch('caption', '')
  const platforms     = watch('platforms', [])

  const [connectedAccounts, setConnectedAccounts] = useState([])
  const [mediaUrls, setMediaUrls]   = useState([])
  const [mediaType, setMediaType]   = useState(null)
  const [loadingAccts, setLoadingAccts] = useState(true)

  useEffect(() => {
    if (!company?.id) return
    getSocialAccounts(company.id).then((snap) => {
      const connected = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((a) => a.status === 'connected')
      setConnectedAccounts(connected)
    }).finally(() => setLoadingAccts(false))
  }, [company?.id])

  const handleMediaUploaded = (url, type) => {
    setMediaUrls((prev) => [...prev, url])
    setMediaType(type.startsWith('video/') ? 'video' : 'image')
  }

  const onSubmit = async (data) => {
    if (!company?.id) { toast.error('No company profile found.'); return }
    if (data.platforms?.length === 0) { toast.error('Select at least one platform.'); return }

    let scheduledAt = null
    if (data.publishOption === 'schedule' && data.scheduledAt) {
      scheduledAt = Timestamp.fromDate(new Date(data.scheduledAt))
    }

    const status = data.publishOption === 'draft' ? 'draft' :
                   data.publishOption === 'schedule' ? 'scheduled' : 'publishing'

    try {
      await createPost({
        companyId:  company.id,
        createdBy:  user.uid,
        caption:    data.caption || '',
        hashtags:   parseHashtags(data.caption || ''),
        mediaUrls,
        mediaType,
        platforms:  data.platforms,
        status,
        scheduledAt,
        publishedAt: null,
        results:    {},
      })

      // Create notification
      const notifMap = {
        draft:      { type: 'info',    title: 'Draft Saved',       message: `Your post has been saved as a draft.` },
        scheduled:  { type: 'info',    title: 'Post Scheduled',    message: `Scheduled for ${scheduledAt ? new Date(scheduledAt.seconds * 1000).toLocaleString() : 'later'} on ${data.platforms?.join(', ')}.` },
        publishing: { type: 'success', title: 'Post Queued',       message: `Publishing to ${data.platforms?.join(', ')} now.` },
      }
      await createNotification(company.id, { ...notifMap[status], link: '/posts' })

      toast.success(
        status === 'draft'      ? 'Draft saved!'        :
        status === 'scheduled'  ? 'Post scheduled!'     :
        'Post queued for publishing!'
      )
      navigate('/posts')
    } catch (err) {
      toast.error(err.message || 'Failed to save post.')
    }
  }

  if (loadingAccts) return <LoadingSpinner />

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-2">
        <PlusCircle size={22} className="text-primary-600" />
        <h1 className="text-2xl font-bold text-gray-900">Create Post</h1>
      </div>

      {connectedAccounts.length === 0 && (
        <div className="flex gap-3 bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-sm text-yellow-800">
          <Info size={18} className="shrink-0 mt-0.5" />
          <p>
            You haven't connected any social platforms yet.{' '}
            <a href="/connect" className="underline font-medium">Connect platforms</a> to publish.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Platform selection */}
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">Target Platforms</h2>
          {connectedAccounts.length === 0 ? (
            <p className="text-sm text-gray-400">No platforms connected.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {connectedAccounts.map((acc) => (
                <label key={acc.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    value={acc.platform}
                    className="accent-primary-600 h-4 w-4"
                    {...register('platforms')}
                  />
                  <span className="text-sm font-medium text-gray-700 capitalize">
                    {acc.platform}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* Caption */}
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">Caption</h2>
          <textarea
            rows={5}
            className="input-field resize-none"
            placeholder="Write your caption here… #hashtags are detected automatically"
            {...register('caption')}
          />
          <div className="flex justify-between mt-1">
            <span className="text-xs text-gray-400">
              Hashtags are auto-parsed. Use # to add them inline.
            </span>
            <span className={`text-xs ${caption.length > 2200 ? 'text-red-500' : 'text-gray-400'}`}>
              {caption.length} chars
            </span>
          </div>

          {/* Per-platform caption warnings */}
          {platforms?.length > 0 && (
            <div className="mt-3 space-y-1">
              {platforms.map((p) => {
                const limit = PLATFORM_LIMITS[p]?.caption
                if (!limit || caption.length <= limit) return null
                return (
                  <p key={p} className="text-xs text-red-500">
                    ⚠️ {capitalize(p)} caption limit is {limit.toLocaleString()} characters.
                  </p>
                )
              })}
            </div>
          )}
        </div>

        {/* Media */}
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">Media</h2>
          <MediaUploader onUploaded={handleMediaUploaded} />
        </div>

        {/* Publish options */}
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">Publish Options</h2>
          <div className="space-y-3">
            {['now', 'schedule', 'draft'].map((option) => (
              <label key={option} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  value={option}
                  className="accent-primary-600 h-4 w-4"
                  {...register('publishOption')}
                />
                <span className="text-sm font-medium text-gray-700">
                  {option === 'now'      ? 'Publish Now' :
                   option === 'schedule' ? 'Schedule for Later' :
                   'Save as Draft'}
                </span>
              </label>
            ))}
          </div>

          {publishOption === 'schedule' && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Schedule Date & Time
              </label>
              <Controller
                name="scheduledAt"
                control={control}
                rules={{
                  required: publishOption === 'schedule' ? 'Pick a date and time' : false,
                  validate: (v) =>
                    !v || new Date(v) > new Date() || 'Scheduled time must be in the future',
                }}
                render={({ field }) => (
                  <DatePicker
                    selected={field.value ? new Date(field.value) : null}
                    onChange={(date) => field.onChange(date?.toISOString())}
                    showTimeSelect
                    dateFormat="MMMM d, yyyy h:mm aa"
                    minDate={new Date()}
                    placeholderText="Select date and time…"
                    className="input-field"
                  />
                )}
              />
              {errors.scheduledAt && (
                <p className="text-red-500 text-xs mt-1">{errors.scheduledAt.message}</p>
              )}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || connectedAccounts.length === 0}
          className="btn-primary w-full py-3 text-base"
        >
          {isSubmitting ? 'Saving…' :
           publishOption === 'draft'    ? 'Save Draft'      :
           publishOption === 'schedule' ? 'Schedule Post'   :
           'Publish Now'}
        </button>
      </form>
    </div>
  )
}

function parseHashtags(text) {
  const matches = text.match(/#\w+/g)
  return matches ? [...new Set(matches)] : []
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)
