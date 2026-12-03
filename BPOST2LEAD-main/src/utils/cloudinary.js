/**
 * Cloudinary unsigned upload utility.
 * No API secret needed — uses an unsigned upload preset.
 */

const CLOUD_NAME   = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
const UPLOAD_URL   = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`

/**
 * Upload a file to Cloudinary and return the secure URL.
 * @param {File}     file        - The file to upload
 * @param {Function} onProgress  - Called with (percent: number)
 * @param {string}   folder      - Cloudinary folder name (optional)
 * @returns {Promise<{url: string, publicId: string, resourceType: string}>}
 */
export function uploadToCloudinary(file, onProgress, folder = 'dmm-saas') {
  return new Promise((resolve, reject) => {
    const formData = new FormData()
    formData.append('file',         file)
    formData.append('upload_preset', UPLOAD_PRESET)
    formData.append('folder',       folder)

    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100)
        onProgress?.(percent)
      }
    })

    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText)
        resolve({
          url:          data.secure_url,
          publicId:     data.public_id,
          resourceType: data.resource_type,
        })
      } else {
        reject(new Error(`Upload failed: ${xhr.statusText}`))
      }
    })

    xhr.addEventListener('error', () => reject(new Error('Upload failed')))

    xhr.open('POST', UPLOAD_URL)
    xhr.send(formData)
  })
}
