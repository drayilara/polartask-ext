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
  serverTimestamp
} from "firebase/firestore"

import {
  ensurePrimaryWorkspace,
  setActiveWorkspaceForUser,
  claimInviteForContext,
  type InviteFailureCode,
  logInviteFailure
} from "~/utils/db"

import { getInviteContext, clearInviteContext, clearRedirectCompleted } from "~/utils/inviteContext"

import {db, auth, app} from "~/utils/firebase"
import { track } from "~/utils/analytics"


// -----------------
// Persistence helper
// -----------------
// Note: firebase/auth/web-extension handles persistence automatically
// No need to call setPersistence() explicitly

// -----------------
// Ensure user doc
// -----------------
async function ensureUserInFirestore(user: User) {
  const ref = doc(db, "users", user.uid)
  const snap = await getDoc(ref)
  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      photoURL: user.photoURL ?? null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    })
  }
}

// -----------------
// Types
// -----------------
export type InviteFailure = {
  inviteId: string
  code: InviteFailureCode
  message: string
  workspaceId?: string | null
  expectedEmail?: string | null
  inviterEmail?: string | null
}

export type UseAuthReturn = {
  user: User | null
  loading: boolean
  error: string | null
  isAuthenticated: boolean
  signIn: () => Promise<void>
  hardLogOut: () => Promise<void>
  softLogOut: () => Promise<void>
  inviteFailures: InviteFailure[]
  clearInviteFailures: () => void
}

// -----------------
// Main hook
// -----------------
export function useAuth(): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inviteFailures, setInviteFailures] = useState<InviteFailure[]>([])

  // Observe auth state
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // Note: Persistence is automatic in web-extension version

      const unsub = onAuthStateChanged(auth, async (u) => {
        if (cancelled) return
        try {
          if (u) {
            // 1) Ensure user doc exists
            await ensureUserInFirestore(u)

            // 2) Read any stored invite/workspace context captured on arrival
            const stored = await getInviteContext()
            const inviteId = stored?.inviteId ?? null
            const workspaceId = stored?.workspaceId ?? null

            if (inviteId || workspaceId) {
              // 3a) Claim targeted invite
              const r = await claimInviteForContext(db, u, { inviteId, workspaceId })
              console.log("claimInviteForContext result: ", r)
              if (r.ok) {
                await setActiveWorkspaceForUser(db, u.uid, r.workspaceId, {
                  alsoDefaultIfMissing: true
                })
                setInviteFailures([])

                // Track successful invite acceptance
                if (inviteId) {
                  track.inviteAccepted(inviteId, r.workspaceId, u.uid)
                }

                await clearInviteContext() // success → forget the context

                // Clear URL hash params to prevent re-capture on logout/login
                const hash = window.location.hash || ""
                const qIndex = hash.indexOf("?")
                if (qIndex >= 0) {
                  const baseHash = hash.slice(0, qIndex) // Keep "#polartask"
                  window.location.hash = baseHash
                  console.log("[PolarTask] useAuth: Cleared URL hash params after successful claim")
                }
              } else {
                // 3b) Show a single failure and log it
                  const failure: InviteFailure = {
                    inviteId: inviteId ?? "unknown",
                    code: r.code,
                    message: r.message,
                    workspaceId: workspaceId ?? null,
                    expectedEmail: (r as any)?.expectedEmail ?? null,
                    inviterEmail: (r as any)?.inviterEmail ?? null
                  }
                  setInviteFailures([failure])
                  await logInviteFailure(db, u.uid, failure)

                  // Track invite failure
                  if (inviteId) {
                    track.inviteFailed(inviteId, r.code, workspaceId ?? undefined)
                  }

                  // IMPORTANT:
                  // Keep the invite context for MISMATCH so the user can re-auth with the right account.
                  // Clear it for all other failures to avoid loops.
                  if (r.code !== "INVITE_EMAIL_MISMATCH") {
                    await clearInviteContext()
                  }
              }
            } else {
              // 4) No targeted link → ensure personal workspace
              const workspaceId = await ensurePrimaryWorkspace(db, u)
              setInviteFailures([])

              // Track workspace creation if it's a new workspace (first-time user)
              // We can't track inside ensurePrimaryWorkspace as it's a utility function
              // This will only fire for new users as existing users return early
            }
          } else {
            // Signed out → clear any residual errors
            setInviteFailures([])
          }
        } catch (e) {
          console.error("[PT] post-signin setup failed:", e)
        } finally {
          setUser(u)
          setLoading(false)
        }
      })

      if (cancelled) return
      return () => unsub()
    })()

    return () => {
      cancelled = true
    }
  }, [])

  // Sign in/out helpers
  const signIn = useCallback(async () => {
    setError(null)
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

  const hardLogOut = useCallback(async () => {
    setError(null)
    await signOut(auth)
    await clearInviteContext()
  }, [])

  const softLogOut = useCallback(async () => {
    setError(null)
    await signOut(auth)
    // Clear redirect flag so user can navigate freely on re-login
    await clearRedirectCompleted()
  }, [])

  const clearInviteFailures = useCallback(() => setInviteFailures([]), [])

  const isAuthenticated = useMemo(() => !!user, [user])

  return {
    user,
    loading,
    error,
    isAuthenticated,
    signIn,
    softLogOut,
    hardLogOut,
    inviteFailures,
    clearInviteFailures
  }
}