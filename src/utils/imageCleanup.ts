// imageCleanup.ts
// Utility functions for cleaning up images from Firebase Storage when removed from task descriptions

import { getStorage, ref, deleteObject } from "firebase/storage"
import { app } from "~/utils/firebase"

const storage = getStorage(app)

/**
 * Extract image URLs from HTML content
 * Only extracts Firebase Storage URLs (workspace assets)
 */
export function extractImageUrlsFromHtml(html: string | undefined): string[] {
  if (!html) return []

  const urls: string[] = []
  // Match <img src="..."> patterns
  const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi
  let match

  while ((match = imgRegex.exec(html)) !== null) {
    const src = match[1]
    // Only include Firebase Storage URLs for workspace assets
    if (src.includes('firebasestorage.googleapis.com') && src.includes('/workspaces/')) {
      urls.push(src)
    }
  }

  return urls
}

/**
 * Extract ALL image URLs from HTML content (for lightbox)
 * Extracts all img src URLs regardless of origin
 */
export function extractAllImageUrlsFromHtml(html: string | undefined): string[] {
  if (!html) return []

  const urls: string[] = []
  const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi
  let match

  while ((match = imgRegex.exec(html)) !== null) {
    urls.push(match[1])
  }

  return urls
}

/**
 * Delete an image from Firebase Storage given its download URL
 */
export async function deleteImageFromStorage(imageUrl: string): Promise<void> {
  try {
    // Extract storage path from Firebase URL
    // URL format: https://firebasestorage.googleapis.com/v0/b/{bucket}/o/{encodedPath}?...
    const decodedUrl = decodeURIComponent(imageUrl)
    const pathMatch = decodedUrl.match(/\/o\/([^?]+)/)

    if (!pathMatch) {
      console.warn("[imageCleanup] Could not extract storage path from URL:", imageUrl)
      return
    }

    const storagePath = pathMatch[1]
    const fileRef = ref(storage, storagePath)
    await deleteObject(fileRef)
  } catch (error: any) {
    // Ignore "object not found" errors (already deleted)
    if (error?.code !== 'storage/object-not-found') {
      console.error("[imageCleanup] Failed to delete image from storage:", error)
    }
  }
}

/**
 * Find and delete images that were removed from content
 * Compares old HTML with new HTML and deletes any images that were removed
 */
export async function cleanupRemovedImages(
  oldHtml: string | undefined,
  newHtml: string | undefined
): Promise<void> {
  const oldUrls = extractImageUrlsFromHtml(oldHtml)
  const newUrls = new Set(extractImageUrlsFromHtml(newHtml))

  // Find URLs that were in old content but not in new
  const removedUrls = oldUrls.filter(url => !newUrls.has(url))

  if (removedUrls.length === 0) return

  // Delete removed images (fire and forget - don't block save)
  for (const url of removedUrls) {
    deleteImageFromStorage(url).catch(() => {
      // Errors already logged in deleteImageFromStorage
    })
  }
}
