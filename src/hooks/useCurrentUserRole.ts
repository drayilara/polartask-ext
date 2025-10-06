// src/hooks/useCurrentUserRole.ts
import { useEffect, useState } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type UserRole = "owner" | "admin" | "member" | null

export type UseCurrentUserRoleReturn = {
  role: UserRole
  loading: boolean
}

export function useCurrentUserRole(
  workspaceId: string | null | undefined,
  userId: string | null | undefined
): UseCurrentUserRoleReturn {
  const [role, setRole] = useState<UserRole>(null)
  const [loading, setLoading] = useState<boolean>(!!workspaceId && !!userId)

  useEffect(() => {
    if (!workspaceId || !userId) {
      setRole(null)
      setLoading(false)
      return
    }

    setLoading(true)

    // Listen directly to the current user's member document
    const memberRef = doc(db, `workspaces/${workspaceId}/members/${userId}`)

    const unsubscribe = onSnapshot(
      memberRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data()
          setRole(data.role || null)
        } else {
          // User is not a member of this workspace
          setRole(null)
        }
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching user role:", error)
        setRole(null)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [workspaceId, userId])

  return { role, loading }
}
