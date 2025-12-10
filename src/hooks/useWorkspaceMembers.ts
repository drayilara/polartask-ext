// src/hooks/useWorkspaceMembers.ts
import { useEffect, useState } from "react"
import { collection, onSnapshot, query, doc, type Unsubscribe } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type WorkspaceMember = {
  userId: string
  role: "owner" | "admin" | "member"
  joinedAt: any
  displayName?: string
  email?: string
  photoURL?: string
  customPhotoURL?: string
  activeProjectId?: string | null // Workspace-scoped active project
}

export type UseWorkspaceMembersReturn = {
  members: WorkspaceMember[]
  loading: boolean
  error: string | null
}

export function useWorkspaceMembers(
  workspaceId: string | null | undefined
): UseWorkspaceMembersReturn {
  const [members, setMembers] = useState<WorkspaceMember[]>([])
  const [loading, setLoading] = useState<boolean>(!!workspaceId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!workspaceId) {
      setMembers([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let membersUnsub: Unsubscribe | undefined
    const userUnsubMap = new Map<string, Unsubscribe>()

    // Track member base data (role, joinedAt) separately from user data
    const memberBaseData = new Map<string, Omit<WorkspaceMember, 'displayName' | 'email' | 'photoURL' | 'customPhotoURL'>>()
    const userData = new Map<string, { displayName?: string; email?: string; photoURL?: string; customPhotoURL?: string }>()

    const updateMembers = () => {
      const combinedMembers: WorkspaceMember[] = []
      memberBaseData.forEach((base, userId) => {
        const user = userData.get(userId) || {}
        combinedMembers.push({
          ...base,
          displayName: user.displayName || user.email || userId,
          email: user.email,
          photoURL: user.customPhotoURL || user.photoURL
        })
      })
      setMembers(combinedMembers)
    }

    try {
      const membersRef = collection(db, `workspaces/${workspaceId}/members`)
      const q = query(membersRef)

      // Listen to workspace members collection
      membersUnsub = onSnapshot(
        q,
        (snapshot) => {
          const currentUserIds = new Set<string>()

          // Update member base data
          snapshot.docs.forEach((docSnap) => {
            const data = docSnap.data()
            const userId = data.userId

            // Skip documents with missing userId to prevent Firestore path errors
            if (!userId || typeof userId !== 'string') {
              console.warn('[useWorkspaceMembers] Skipping member with invalid userId:', docSnap.id)
              return
            }

            currentUserIds.add(userId)

            memberBaseData.set(userId, {
              userId,
              role: data.role,
              joinedAt: data.joinedAt,
              activeProjectId: data.activeProjectId || null
            })

            // Set up real-time listener for this user's data if not already set up
            if (!userUnsubMap.has(userId)) {
              const userUnsub = onSnapshot(
                doc(db, "users", userId),
                (userSnap) => {
                  if (userSnap.exists()) {
                    const userDataSnap = userSnap.data()
                    userData.set(userId, {
                      displayName: userDataSnap?.displayName,
                      email: userDataSnap?.email,
                      photoURL: userDataSnap?.photoURL,
                      customPhotoURL: userDataSnap?.customPhotoURL
                    })
                  } else {
                    userData.set(userId, {})
                  }
                  updateMembers()
                },
                (err) => {
                  console.error(`Error listening to user ${userId}:`, err)
                  userData.set(userId, {})
                  updateMembers()
                }
              )
              userUnsubMap.set(userId, userUnsub)
            }
          })

          // Clean up listeners for removed members
          userUnsubMap.forEach((unsub, userId) => {
            if (!currentUserIds.has(userId)) {
              unsub()
              userUnsubMap.delete(userId)
              memberBaseData.delete(userId)
              userData.delete(userId)
            }
          })

          updateMembers()
          setLoading(false)
        },
        (err) => {
          setError(err?.message ?? String(err))
          setLoading(false)
        }
      )
    } catch (err: any) {
      setError(err?.message ?? String(err))
      setLoading(false)
    }

    return () => {
      if (membersUnsub) membersUnsub()
      userUnsubMap.forEach((unsub) => unsub())
      userUnsubMap.clear()
    }
  }, [workspaceId])

  return {
    members,
    loading,
    error
  }
}
