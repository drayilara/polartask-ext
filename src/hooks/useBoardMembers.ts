// src/hooks/useBoardMembers.ts
import { useEffect, useState } from "react"
import { collection, onSnapshot, query, where, doc, type Unsubscribe } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type BoardMember = {
  userId: string
  email: string
  role: "admin" | "member"
  displayName?: string
  photoURL?: string
  customPhotoURL?: string
}

export type UseBoardMembersReturn = {
  members: BoardMember[]
  loading: boolean
  error: string | null
}

/**
 * Hook to fetch board-specific members from the boardMemberships collection.
 * These are users who have been invited to specific boards but are NOT full workspace members.
 */
export function useBoardMembers(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined
): UseBoardMembersReturn {
  const [members, setMembers] = useState<BoardMember[]>([])
  const [loading, setLoading] = useState<boolean>(!!workspaceId && !!projectId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!workspaceId || !projectId) {
      setMembers([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let membersUnsub: Unsubscribe | undefined
    const userUnsubMap = new Map<string, Unsubscribe>()

    // Track member base data (from boardMemberships) separately from user profile data
    const memberBaseData = new Map<string, { userId: string; email: string; role: "admin" | "member" }>()
    const userData = new Map<string, { displayName?: string; photoURL?: string; customPhotoURL?: string }>()

    const updateMembers = () => {
      const combinedMembers: BoardMember[] = []
      memberBaseData.forEach((base, odometer) => {
        const user = userData.get(odometer) || {}
        combinedMembers.push({
          ...base,
          displayName: user.displayName || base.email || odometer,
          photoURL: user.customPhotoURL || user.photoURL,
          customPhotoURL: user.customPhotoURL
        })
      })
      setMembers(combinedMembers)
    }

    try {
      // Query flat boardMemberships collection
      const q = query(
        collection(db, "boardMemberships"),
        where("workspaceId", "==", workspaceId),
        where("projectId", "==", projectId)
      )

      // Listen to boardMemberships collection
      membersUnsub = onSnapshot(
        q,
        (snapshot) => {
          const currentUserIds = new Set<string>()

          // Update member base data
          snapshot.docs.forEach((docSnap) => {
            const data = docSnap.data()
            const odometer = data.userId

            // Skip documents with missing userId
            if (!odometer || typeof odometer !== 'string') {
              console.warn('[useBoardMembers] Skipping board member with invalid userId:', docSnap.id)
              return
            }

            currentUserIds.add(odometer)

            memberBaseData.set(odometer, {
              userId: odometer,
              email: data.email || '',
              role: data.role || 'member'
            })

            // Set up real-time listener for this user's profile data if not already set up
            if (!userUnsubMap.has(odometer)) {
              const userUnsub = onSnapshot(
                doc(db, "users", odometer),
                (userSnap) => {
                  if (userSnap.exists()) {
                    const userDataSnap = userSnap.data()
                    userData.set(odometer, {
                      displayName: userDataSnap?.displayName,
                      photoURL: userDataSnap?.photoURL,
                      customPhotoURL: userDataSnap?.customPhotoURL
                    })
                  } else {
                    userData.set(odometer, {})
                  }
                  updateMembers()
                },
                (err) => {
                  console.error(`[useBoardMembers] Error listening to user ${odometer}:`, err)
                  userData.set(odometer, {})
                  updateMembers()
                }
              )
              userUnsubMap.set(odometer, userUnsub)
            }
          })

          // Clean up listeners for removed members
          userUnsubMap.forEach((unsub, odometer) => {
            if (!currentUserIds.has(odometer)) {
              unsub()
              userUnsubMap.delete(odometer)
              memberBaseData.delete(odometer)
              userData.delete(odometer)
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
  }, [workspaceId, projectId])

  return {
    members,
    loading,
    error
  }
}
