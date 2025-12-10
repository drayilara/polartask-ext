import { useState } from "react"
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { app } from "~/utils/firebase"

const storage = getStorage(app)

export type FileAttachment = {
  url: string
  name: string
  size: number
  type: string  // MIME type
}

export type UseFileUploadReturn = {
  upload: (file: File, path: string) => Promise<FileAttachment>
  uploading: boolean
  error: string | null
}

type UseFileUploadOptions = {
  maxSizeMB?: number  // Default: 100
}

// Blocked video types
const BLOCKED_TYPES = [
  'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
  'video/x-msvideo', 'video/x-ms-wmv', 'video/mpeg', 'video/3gpp',
  'video/x-flv', 'video/x-matroska'
]

export function useFileUpload(options: UseFileUploadOptions = {}): UseFileUploadReturn {
  const maxSizeMB = options.maxSizeMB ?? 100

  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File, path: string): Promise<FileAttachment> => {
    setUploading(true)
    setError(null)

    try {
      // Block video files
      if (BLOCKED_TYPES.includes(file.type) || file.type.startsWith('video/')) {
        throw new Error("Video files are not allowed.")
      }

      // Validate file size
      const maxSize = maxSizeMB * 1024 * 1024
      if (file.size > maxSize) {
        throw new Error(`File too large. Maximum size is ${maxSizeMB}MB.`)
      }

      // Upload to Firebase Storage
      const storageRef = ref(storage, path)
      await uploadBytes(storageRef, file)

      // Get download URL
      const downloadURL = await getDownloadURL(storageRef)

      return {
        url: downloadURL,
        name: file.name,
        size: file.size,
        type: file.type
      }
    } catch (err: any) {
      const errorMessage = err?.message ?? "Failed to upload file"
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setUploading(false)
    }
  }

  return {
    upload,
    uploading,
    error
  }
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'

  const units = ['B', 'KB', 'MB', 'GB']
  const k = 1024
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${units[i]}`
}

/**
 * Check if a file is an image
 */
export function isImageFile(file: File | { type: string }): boolean {
  return file.type.startsWith('image/')
}

/**
 * Check if a file is a PDF
 */
export function isPdfFile(file: File | { type: string }): boolean {
  return file.type === 'application/pdf'
}
