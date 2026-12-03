import { useRef, useState } from 'react'
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage'
import toast from 'react-hot-toast'
import { ImagePlus, X, Film } from 'lucide-react'
import { storage } from '../lib/firebase'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const VIDEO_TYPES = ['video/mp4', 'video/quicktime']

/**
 * Uploads to companies/{cid}/media/. Value: { mediaUrls, mediaPaths, mediaType }.
 * Up to 10 images, or exactly 1 video.
 */
export default function MediaUploader({ companyId, value, onChange, disabled }) {
  const input = useRef(null)
  const [progress, setProgress] = useState(null)
  const { mediaUrls = [], mediaPaths = [], mediaType = null } = value

  const pick = async (files) => {
    const list = Array.from(files || [])
    if (!list.length) return
    const isVideo = VIDEO_TYPES.includes(list[0].type)
    if (isVideo && (list.length > 1 || mediaUrls.length)) return toast.error('A post can have one video, or up to 10 images.')
    if (!isVideo && mediaType === 'video') return toast.error('Remove the video first to add images.')
    if (!isVideo && mediaUrls.length + list.length > 10) return toast.error('Up to 10 images per post.')
    for (const f of list) {
      if (![...IMAGE_TYPES, ...VIDEO_TYPES].includes(f.type)) return toast.error(`${f.name}: use JPG, PNG, WebP or MP4.`)
      if (f.size > 100 * 1024 * 1024) return toast.error(`${f.name} is over 100 MB.`)
      if (IMAGE_TYPES.includes(f.type) && f.size > 8 * 1024 * 1024) return toast.error(`${f.name}: images must be under 8 MB for Instagram.`)
    }

    const urls = [...mediaUrls]
    const paths = [...mediaPaths]
    try {
      for (const [i, f] of list.entries()) {
        const path = `companies/${companyId}/media/${Date.now()}_${i}_${f.name.replace(/[^\w.-]/g, '_')}`
        const task = uploadBytesResumable(ref(storage, path), f, { contentType: f.type })
        await new Promise((resolve, reject) => task.on('state_changed',
          (s) => setProgress(Math.round((s.bytesTransferred / s.totalBytes) * 100)), reject, resolve))
        urls.push(await getDownloadURL(task.snapshot.ref))
        paths.push(path)
      }
      onChange({ mediaUrls: urls, mediaPaths: paths, mediaType: isVideo ? 'video' : 'image' })
    } catch (e) {
      toast.error(`Upload failed: ${e.message}`)
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  const remove = (i) => {
    const urls = mediaUrls.filter((_, j) => j !== i)
    onChange({ mediaUrls: urls, mediaPaths: mediaPaths.filter((_, j) => j !== i), mediaType: urls.length ? mediaType : null })
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {mediaUrls.map((u, i) => (
          <div key={u} className="relative h-24 w-24 rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
            {mediaType === 'video'
              ? <div className="h-full w-full flex items-center justify-center"><Film className="text-gray-400" /></div>
              : <img src={u} alt="" className="h-full w-full object-cover" />}
            {!disabled && (
              <button type="button" onClick={() => remove(i)} className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white" aria-label="Remove">
                <X size={12} />
              </button>
            )}
          </div>
        ))}
        {!disabled && mediaType !== 'video' && mediaUrls.length < 10 && (
          <button type="button" onClick={() => input.current?.click()} disabled={progress !== null}
            className="h-24 w-24 rounded-lg border-2 border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-400 hover:border-primary-400 hover:text-primary-600">
            <ImagePlus size={20} />
            <span className="text-xs mt-1">{progress !== null ? `${progress}%` : 'Add media'}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" hidden multiple accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(',')} onChange={(e) => pick(e.target.files)} />
    </div>
  )
}
