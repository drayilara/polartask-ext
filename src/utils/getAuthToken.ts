// src/utils/getAuthToken.ts
import { auth } from "./firebase"

/**
 * Get Firebase ID token for the currently authenticated user
 * Automatically handles token refresh if expired
 *
 * @returns Firebase ID token or null if user not authenticated
 */
export async function getAuthToken(): Promise<string | null> {
  try {
    const user = auth.currentUser

    if (!user) {
      console.warn('[getAuthToken] No authenticated user')
      return null
    }

    // getIdToken() automatically refreshes if expired
    const idToken = await user.getIdToken()

    return idToken
  } catch (error: any) {
    console.error('[getAuthToken] Failed to get ID token:', error?.message || error)
    return null
  }
}
