import { useState, useRef } from 'react'
import { UploadCloud, X, Film, CheckCircle2, AlertCircle } from 'lucide-react'
import { uploadToCloudinary } from '../utils/cloudinary'

const MAX_IMAGE_SIZE = 10 * 1024 * 1024   // 10 MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024  // 100 MB
const ACCEPT = 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime'

export default function MediaUploader({ onUploaded }) {
  const inputRef    = useRef(null)
  const [files, setFiles]       = useState([])
  const [dragging, setDragging] = useState(false)

  const handleFiles = (fileList) => {
    Array.from(fileList).forEach((file) => {
      const isVideo = file.type.startsWith('video/')
      const limit   = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE

      if (file.size > limit) {
        alert(`${file.name} exceeds the ${isVideo ? '100 MB video' : '10 MB image'} limit.`)
        return
      }

      const preview = URL.createObjectURL(file)
      const entry   = { file, preview, url: null, progress: 0, error: null }

      setFiles((prev) => [...prev, entry])

      uploadToCloudinary(
        file,
        (pct) => setFiles((prev) =>
          prev.map((f) => f.file === file ? { ...f, progress: pct } : f)
        ),
        'dmm-saas/media',
      )
        .then(({ url, resourceType }) => {
          setFiles((prev) =>
            prev.map((f) => f.file === file ? { ...f, url, progress: 100 } : f)
          )
          onUploaded?.(url, file.type)
        })
        .catch((err) => {
          setFiles((prev) =>
            prev.map((f) => f.file === file ? { ...f, error: err.message } : f)
          )
        })
    })
  }

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-primary-400 bg-primary-50'
            : 'border-gray-300 hover:border-primary-400 hover:bg-gray-50'
        }`}
      >
        <UploadCloud className="mx-auto h-10 w-10 text-gray-400 mb-2" />
        <p className="text-sm text-gray-600">
          <span className="font-medium text-primary-600">Click to upload</span> or drag & drop
        </p>
        <p className="text-xs text-gray-400 mt-1">
          Images (JPG, PNG, GIF, WebP) · Videos (MP4, MOV) · Max 10 MB / 100 MB
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {/* Preview grid */}
      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {files.map((f, i) => (
            <div key={i} className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-100 aspect-square">

              {/* Thumbnail */}
              {f.file.type.startsWith('video/') ? (
                <div className="h-full w-full flex flex-col items-center justify-center bg-gray-800 gap-2">
                  <Film size={28} className="text-gray-300" />
                  <p className="text-xs text-gray-400 truncate px-2 max-w-full">{f.file.name}</p>
                </div>
              ) : (
                <img src={f.preview} alt="" className="h-full w-full object-cover" />
              )}

              {/* Upload progress overlay */}
              {f.progress > 0 && f.progress < 100 && !f.error && (
                <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-2">
                  <div className="w-16 h-1.5 bg-gray-600 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-all duration-300"
                      style={{ width: `${f.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-white font-medium">{f.progress}%</p>
                </div>
              )}

              {/* Uploaded badge */}
              {f.url && (
                <div className="absolute bottom-2 left-2">
                  <span className="flex items-center gap-1 text-xs font-medium bg-green-500 text-white px-2 py-0.5 rounded-full">
                    <CheckCircle2 size={10} /> Uploaded
                  </span>
                </div>
              )}

              {/* Error overlay */}
              {f.error && (
                <div className="absolute inset-0 bg-red-900/70 flex flex-col items-center justify-center p-2 gap-1">
                  <AlertCircle size={20} className="text-red-200" />
                  <p className="text-xs text-red-200 text-center">{f.error}</p>
                </div>
              )}

              {/* Remove button */}
              <button
                onClick={(e) => { e.stopPropagation(); removeFile(i) }}
                className="absolute top-1.5 right-1.5 h-6 w-6 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center transition-colors"
              >
                <X size={12} className="text-white" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
