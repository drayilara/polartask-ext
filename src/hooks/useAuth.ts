// src/hooks/useAuth.ts
// @ts-nocheck
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  signInWithCredential,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  type User
} from "firebase/auth/web-extension"
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  onSnapshot
} from "firebase/firestore"

import { ensurePrimaryWorkspace } from "~/utils/db"
import {db, auth, app} from "~/utils/firebase"

// -----------------
// Constants
// -----------------
const MAX_SETUP_RETRIES = 3
const RETRY_BASE_DELAY_MS = 1000

// -----------------
// Persistence helper
// -----------------
// Note: firebase/auth/web-extension handles persistence automatically
// No need to call setPersistence() explicitly

// -----------------
// Wait for Cloud Function to create user doc
// -----------------
// Uses real-time listener (not polling) - gets notified immediately when doc appears
function waitForUserDoc(userId: string, timeoutMs = 10000): Promise<boolean> {
  return new Promise((resolve) => {
    const ref = doc(db, "users", userId)

    // Set timeout to avoid waiting forever if Cloud Function fails
    const timeout = setTimeout(() => {
      unsubscribe()
      console.warn(`[waitForUserDoc] Timed out waiting for user doc: ${userId}`)
      resolve(false)
    }, timeoutMs)

    // Listen for doc creation - resolves as soon as doc appears
    const unsubscribe = onSnapshot(ref, (snap) => {
      if (snap.exists()) {
        clearTimeout(timeout)
        unsubscribe()
        console.log(`[waitForUserDoc] User doc found for: ${userId}`)
        resolve(true)
      }
    }, (error) => {
      console.error('[waitForUserDoc] Listener error:', error)
      clearTimeout(timeout)
      unsubscribe()
      resolve(false)
    })
  })
}

// -----------------
// Update profile fields if missing
// -----------------
// For board-only users who later sign in with Google, their profile data may be incomplete
async function updateUserProfileIfNeeded(user: User): Promise<void> {
  const ref = doc(db, "users", user.uid)
  const snap = await getDoc(ref)

  if (!snap.exists()) {
    throw new Error('User doc not found - Cloud Function may have failed')
  }

  const data = snap.data()
  const needsUpdate = !data.displayName || !data.photoURL || !data.email

  if (needsUpdate) {
    await setDoc(ref, {
      displayName: data.displayName || user.displayName || null,
      photoURL: data.photoURL || user.photoURL || null,
      email: data.email || user.email || null,
      updatedAt: serverTimestamp()
    }, { merge: true })
    console.log(`[updateUserProfileIfNeeded] Updated profile for: ${user.uid}`)
  }
}

// -----------------
// Validate setup completed
// -----------------
async function validateSetup(userId: string): Promise<{ valid: boolean; missing: string[] }> {
  const missing: string[] = []

  // Check user doc exists
  const userDoc = await getDoc(doc(db, "users", userId))
  if (!userDoc.exists()) {
    missing.push("user_doc")
    return { valid: false, missing }
  }

  const userData = userDoc.data()

  // Check user has workspace references
  if (!userData.defaultWorkspaceId) {
    missing.push("defaultWorkspaceId")
  }
  if (!userData.activeWorkspaceId) {
    missing.push("activeWorkspaceId")
  }

  // If user has workspace references, verify workspace exists
  if (userData.defaultWorkspaceId) {
    const wsDoc = await getDoc(doc(db, "workspaces", userData.defaultWorkspaceId))
    if (!wsDoc.exists()) {
      missing.push("workspace_doc")
    } else {
      // Check billing fields exist on workspace
      const wsData = wsDoc.data()
      if (!wsData.plan) {
        missing.push("workspace_plan")
      }
    }
  }

  return {
    valid: missing.length === 0,
    missing
  }
}

// -----------------
// Report setup failure to Slack
// -----------------
async function reportSetupFailure(
  userId: string,
  email: string | null,
  step: 'user_creation' | 'workspace_creation' | 'validation',
  error: string,
  attempts: number
): Promise<void> {
  try {
    chrome.runtime.sendMessage({
      type: 'REPORT_SETUP_FAILURE',
      payload: {
        userId,
        email,
        step,
        error,
        attempts,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent
      }
    }, (response) => {
      if (response?.ok) {
        console.log('[PT] Setup failure reported to support')
      } else {
        console.error('[PT] Failed to report setup failure:', response?.error)
      }
    })
  } catch (e) {
    console.error('[PT] Error reporting setup failure:', e)
  }
}

// -----------------
// Setup with retry logic
// -----------------
async function setupWithRetry(
  user: User
): Promise<{ success: boolean; error?: string; step?: string }> {
  let lastError: string = ''
  let failedStep: 'user_creation' | 'workspace_creation' | 'validation' = 'user_creation'

  for (let attempt = 1; attempt <= MAX_SETUP_RETRIES; attempt++) {
    try {
      console.log(`[PT] Setup attempt ${attempt}/${MAX_SETUP_RETRIES}`)

      // Step 1: Wait for Cloud Function to create user doc
      // This uses a real-time listener, not polling
      failedStep = 'user_creation'
      const userDocExists = await waitForUserDoc(user.uid)
      if (!userDocExists) {
        throw new Error('User doc not created by Cloud Function within timeout')
      }

      // Step 2: Update profile if needed (for board-only users who later sign in)
      await updateUserProfileIfNeeded(user)

      // Step 3: Ensure workspace exists (creates workspace + adds refs to user)
      failedStep = 'workspace_creation'
      await ensurePrimaryWorkspace(db, user)

      // Step 4: Validate setup completed
      failedStep = 'validation'
      const validation = await validateSetup(user.uid)

      if (validation.valid) {
        console.log(`[PT] Setup completed successfully on attempt ${attempt}`)
        return { success: true }
      }

      lastError = `Validation failed: missing ${validation.missing.join(', ')}`
      console.warn(`[PT] Setup validation failed on attempt ${attempt}:`, lastError)

    } catch (e: any) {
      lastError = e?.message || String(e) || 'Unknown error'
      console.error(`[PT] Setup attempt ${attempt}/${MAX_SETUP_RETRIES} failed at ${failedStep}:`, e)
    }

    // Wait before retrying (exponential backoff)
    if (attempt < MAX_SETUP_RETRIES) {
      const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1)
      console.log(`[PT] Retrying in ${delay}ms...`)
      await new Promise(r => setTimeout(r, delay))
    }
  }

  // All retries exhausted - report to Slack
  console.error(`[PT] Setup failed after ${MAX_SETUP_RETRIES} attempts`)
  await reportSetupFailure(user.uid, user.email, failedStep, lastError, MAX_SETUP_RETRIES)

  return {
    success: false,
    error: lastError,
    step: failedStep
  }
}

// -----------------
// Types
// -----------------
export type UseAuthReturn = {
  user: User | null
  loading: boolean
  error: string | null
  setupError: string | null
  isAuthenticated: boolean
  signIn: () => Promise<void>
  signOutUser: () => Promise<void>
}

// -----------------
// Main hook
// -----------------
export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [setupError, setSetupError] = useState<string | null>(null)

  // Observe auth state
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // Note: Persistence is automatic in web-extension version

      const unsub = onAuthStateChanged(auth, async (u) => {
        if (cancelled) return

        // Reset setup error on auth state change
        setSetupError(null)

        if (u) {
          // Run setup with retry logic
          const result = await setupWithRetry(u)

          if (!result.success) {
            // Setup failed after all retries
            // Still set user so they can access help/support
            setSetupError(result.error || 'Setup failed')
            console.error(`[PT] Setup failed at ${result.step}: ${result.error}`)
          }
        }

        setUser(u)
        setLoading(false)
      })

      if (cancelled) return
      return () => unsub()
    })()

    return () => {
      cancelled = true
    }
  }, [])

  // Sign in helper
  const signIn = useCallback(async () => {
    setError(null)
    setSetupError(null)
    try {
      const res = await chrome.runtime.sendMessage({ type: "PT_GOOGLE_OAUTH" })
      if (!res?.ok) throw new Error(res?.error || "OAuth failed")

      const cred = res.idToken
        ? GoogleAuthProvider.credential(res.idToken as string)
        : GoogleAuthProvider.credential(null, res.accessToken as string)

      await signInWithCredential(auth, cred)
    } catch (e: any) {
      setError(e?.message ?? String(e))
      throw e
    }
  }, [])

  // Sign out helper
  const signOutUser = useCallback(async () => {
    setError(null)
    setSetupError(null)
    await signOut(auth)
  }, [])

  const isAuthenticated = useMemo(() => !!user, [user])

  return {
    user,
    loading,
    error,
    setupError,
    isAuthenticated,
    signIn,
    signOutUser
  }
}
