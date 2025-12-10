// src/hooks/useUser.ts
import { useEffect, useState } from "react"
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth/web-extension"
import { auth, db } from "~/utils/firebase"
import { doc, onSnapshot, type Unsubscribe } from "firebase/firestore"

export type BoardOnlyAccess = {
  workspaceId: string
  projectId: string
  role?: "member" | "admin"  // Optional for backwards compatibility
}

export type UserDoc = {
  uid: string
  email?: string | null
  displayName?: string | null
  photoURL?: string | null
  customPhotoURL?: string | null
  createdAt?: any
  updatedAt?: any
  activeWorkspaceId?: string | null
  defaultWorkspaceId?: string | null
  activeProjectId?: string | null
  workspaceIds?: string[]
  boardOnlyAccess?: BoardOnlyAccess[]  // For users with board-level access only
  notifications?: any
  timezone?: string | null  // IANA timezone e.g., "America/New_York"
  [key: string]: any
}

export type UseUserReturn = {
  authUser: FirebaseUser | null
  userDoc: UserDoc | null
  loading: boolean
  error: string | null
}

export function useUser(): UseUserReturn {
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null)
  const [userDoc, setUserDoc] = useState<UserDoc | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let userDocUnsub: Unsubscribe | null = null

    const authUnsub = onAuthStateChanged(auth, (u) => {
      setAuthUser(u)
      setLoading(true)

      // Clean up previous user document listener
      if (userDocUnsub) {
        userDocUnsub()
        userDocUnsub = null
      }

      if (u) {
        // Set up real-time listener for user document
        userDocUnsub = onSnapshot(
          doc(db, "users", u.uid),
          (snap) => {
            if (snap.exists()) {
              setUserDoc({ uid: u.uid, ...snap.data() } as UserDoc)
            } else {
              // Document doesn't exist yet, create default user doc
              setUserDoc({
                uid: u.uid,
                email: u.email ?? null,
                displayName: u.displayName ?? null,
                photoURL: u.photoURL ?? null,
                activeWorkspaceId: null,
                defaultWorkspaceId: null,
                activeProjectId: null,
                workspaceIds: []
              })
            }
            setLoading(false)
            setError(null)
          },
          (err) => {
            setError(err?.message ?? String(err))
            setLoading(false)
          }
        )
      } else {
        setUserDoc(null)
        setLoading(false)
      }
    })

    return () => {
      authUnsub()
      if (userDocUnsub) userDocUnsub()
    }
  }, [])

  return { authUser, userDoc, loading, error }
}