import { useState } from "react"
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { app } from "~/utils/firebase"

const storage = getStorage(app)

export type UseImageUploadReturn = {
  upload: (file: File, path: string) => Promise<string>
  uploading: boolean
  progress: number
  error: string | null
}

type ImageUploadOptions = {
  maxDimension?: number  // Max width/height for resize (default: 400)
  maxSizeMB?: number     // Max file size in MB (default: 5)
  skipResize?: boolean   // Skip resizing (default: false)
}

export function useImageUpload(options: ImageUploadOptions | number = {}): UseImageUploadReturn {
  // Support legacy number parameter for backward compatibility
  const opts: ImageUploadOptions = typeof options === 'number'
    ? { maxDimension: options }
    : options

  const maxDimension = opts.maxDimension ?? 400
  const maxSizeMB = opts.maxSizeMB ?? 5
  const skipResize = opts.skipResize ?? false

  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File, path: string): Promise<string> => {
    setUploading(true)
    setProgress(0)
    setError(null)

    try {
      // Validate file type
      const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"]
      if (!validTypes.includes(file.type)) {
        throw new Error("Invalid file type. Please upload a JPG, PNG, or WebP image.")
      }

      // Validate file size
      const maxSize = maxSizeMB * 1024 * 1024
      if (file.size > maxSize) {
        throw new Error(`File too large. Maximum size is ${maxSizeMB}MB.`)
      }

      // Resize and compress image (unless skipResize is true)
      const resizedFile = skipResize ? file : await resizeImage(file, maxDimension, maxDimension)

      // Upload to Firebase Storage
      const storageRef = ref(storage, path)
      setProgress(50)

      await uploadBytes(storageRef, resizedFile)
      setProgress(75)

      // Get download URL
      const downloadURL = await getDownloadURL(storageRef)
      setProgress(100)

      return downloadURL
    } catch (err: any) {
      const errorMessage = err?.message ?? "Failed to upload image"
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setUploading(false)
    }
  }

  return {
    upload,
    uploading,
    progress,
    error
  }
}

// Helper function to resize image using canvas
async function resizeImage(file: File, maxWidth: number, maxHeight: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")

    img.onload = () => {
      let width = img.width
      let height = img.height

      // Calculate new dimensions while maintaining aspect ratio
      if (width > height) {
        if (width > maxWidth) {
          height = (height * maxWidth) / width
          width = maxWidth
        }
      } else {
        if (height > maxHeight) {
          width = (width * maxHeight) / height
          height = maxHeight
        }
      }

      canvas.width = width
      canvas.height = height

      if (!ctx) {
        reject(new Error("Failed to get canvas context"))
        return
      }

      // Draw and compress
      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob)
          } else {
            reject(new Error("Failed to create blob from canvas"))
          }
        },
        "image/jpeg",
        0.9 // Quality: 90%
      )
    }

    img.onerror = () => {
      reject(new Error("Failed to load image"))
    }

    img.src = URL.createObjectURL(file)
  })
}
