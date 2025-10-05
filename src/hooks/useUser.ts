// src/hooks/useUser.ts
import { useEffect, useState } from "react"
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth"
import { auth, db } from "~/utils/firebase"
import { doc, getDoc } from "firebase/firestore"

export type UserDoc = {
  uid: string
  email?: string | null
  displayName?: string | null
  photoURL?: string | null
  createdAt?: any
  updatedAt?: any
  activeWorkspaceId?: string | null
  defaultWorkspaceId?: string | null
  activeProjectId?: string | null
  workspaceIds?: string[]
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
    const unsub = onAuthStateChanged(auth, async (u) => {
      setAuthUser(u)
      if (u) {
        try {
          const snap = await getDoc(doc(db, "users", u.uid))
          if (snap.exists()) {
            setUserDoc({ uid: u.uid, ...snap.data() } as UserDoc)
          } else {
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
        } catch (e: any) {
          setError(e?.message ?? String(e))
        }
      } else {
        setUserDoc(null)
      }
      setLoading(false)
    })

    return () => unsub()
  }, [])

  return { authUser, userDoc, loading, error }
}