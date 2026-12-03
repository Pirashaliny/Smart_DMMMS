import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage'
import { storage } from './firebaseConfig'

/**
 * Upload a file and return a promise that resolves to the download URL.
 * @param {File} file
 * @param {string} path  – e.g. "media/companyId/filename.jpg"
 * @param {Function} onProgress  – called with (percent: number)
 */
export function uploadFile(file, path, onProgress) {
  return new Promise((resolve, reject) => {
    const storageRef = ref(storage, path)
    const task = uploadBytesResumable(storageRef, file)

    task.on(
      'state_changed',
      (snapshot) => {
        const percent = Math.round(
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
        )
        onProgress?.(percent)
      },
      reject,
      async () => {
        const url = await getDownloadURL(task.snapshot.ref)
        resolve(url)
      },
    )
  })
}

/**
 * Delete a file from Storage given its full gs:// or https download URL.
 */
export async function deleteFile(url) {
  const fileRef = ref(storage, url)
  await deleteObject(fileRef)
}
