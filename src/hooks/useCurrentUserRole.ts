// src/hooks/useCurrentUserRole.ts
import { useEffect, useState } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { BoardOnlyAccess } from "~/hooks/useUser"

export type UserRole = "owner" | "admin" | "member" | null

export type UseCurrentUserRoleReturn = {
  role: UserRole
  loading: boolean
  isBoardOnlyUser: boolean
}

export function useCurrentUserRole(
  workspaceId: string | null | undefined,
  userId: string | null | undefined,
  boardOnlyAccess?: BoardOnlyAccess[]
): UseCurrentUserRoleReturn {
  const [role, setRole] = useState<UserRole>(null)
  const [loading, setLoading] = useState<boolean>(!!workspaceId && !!userId)

  // Find board-only access for this workspace
  const boardAccess = boardOnlyAccess?.find(b => b.workspaceId === workspaceId)
  const hasBoardOnlyAccess = !!boardAccess

  useEffect(() => {
    if (!workspaceId || !userId) {
      setRole(null)
      setLoading(false)
      return
    }

    setLoading(true)

    // Listen directly to the current user's member document
    // Use argument-based path construction for better undefined handling
    const memberRef = doc(db, "workspaces", workspaceId, "members", userId)

    const unsubscribe = onSnapshot(
      memberRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data()
          setRole(data.role || null)
        } else {
          // User is not a workspace member - check if they have board-only access
          if (boardAccess) {
            // Use the role from boardOnlyAccess, default to "member" if missing
            setRole(boardAccess.role || "member")
          } else {
            setRole(null)
          }
        }
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching user role:", error)
        // On error, still check board-only access
        if (boardAccess) {
          setRole(boardAccess.role || "member")
        } else {
          setRole(null)
        }
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [workspaceId, userId, boardAccess])

  return { role, loading, isBoardOnlyUser: hasBoardOnlyAccess }
}
