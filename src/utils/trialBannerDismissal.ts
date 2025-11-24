/**
 * Trial Banner Dismissal Utility
 * Manages 24-hour dismissal state for the trial banner using chrome.storage.local
 */

const STORAGE_KEY_PREFIX = 'trialBannerDismissedUntil_'

/**
 * Check if chrome.storage is available
 */
function hasChromeStorage(): boolean {
  return typeof chrome !== "undefined" && !!chrome.storage?.local
}

/**
 * Save banner dismissal for 24 hours
 * @param workspaceId - The workspace ID to dismiss the banner for
 */
export async function saveBannerDismissal(workspaceId: string): Promise<void> {
  const dismissedUntil = new Date()
  dismissedUntil.setHours(dismissedUntil.getHours() + 24)

  const storageKey = `${STORAGE_KEY_PREFIX}${workspaceId}`
  const value = dismissedUntil.toISOString()

  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [storageKey]: value })
  } else {
    // Fallback to localStorage
    localStorage.setItem(storageKey, value)
  }
}

/**
 * Check if the banner should be shown
 * Returns true if banner should show, false if still dismissed
 * @param workspaceId - The workspace ID to check
 */
export async function shouldShowBanner(workspaceId: string): Promise<boolean> {
  const storageKey = `${STORAGE_KEY_PREFIX}${workspaceId}`

  let dismissedUntil: string | null = null

  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(storageKey)
    dismissedUntil = result[storageKey] || null
  } else {
    // Fallback to localStorage
    dismissedUntil = localStorage.getItem(storageKey)
  }

  // If no dismissal recorded, show the banner
  if (!dismissedUntil) {
    return true
  }

  // Check if dismissal period has expired
  const dismissedUntilDate = new Date(dismissedUntil)
  const now = new Date()

  // If dismissal period expired, clear it and show banner
  if (now >= dismissedUntilDate) {
    await clearBannerDismissal(workspaceId)
    return true
  }

  // Still within dismissal period
  return false
}

/**
 * Clear banner dismissal state
 * @param workspaceId - The workspace ID to clear dismissal for
 */
export async function clearBannerDismissal(workspaceId: string): Promise<void> {
  const storageKey = `${STORAGE_KEY_PREFIX}${workspaceId}`

  if (hasChromeStorage()) {
    await chrome.storage.local.remove(storageKey)
  } else {
    // Fallback to localStorage
    localStorage.removeItem(storageKey)
  }
}
