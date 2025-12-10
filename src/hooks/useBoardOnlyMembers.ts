// src/hooks/useBoardOnlyMembers.ts
import { useEffect, useState } from "react"
import { collection, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type BoardOnlyMember = {
  userId: string
  email?: string
  displayName?: string
  photoURL?: string
  projectIds: string[] // All projects they have access to in this workspace
}

export type UseBoardOnlyMembersReturn = {
  members: BoardOnlyMember[]
  loading: boolean
  error: string | null
}

export function useBoardOnlyMembers(
  workspaceId: string | null | undefined
): UseBoardOnlyMembersReturn {
  const [members, setMembers] = useState<BoardOnlyMember[]>([])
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

    // Query all users and filter for those with boardOnlyAccess for this workspace
    // Note: Firestore can't query array-contains with partial object match,
    // so we fetch users with boardOnlyAccess and filter client-side
    const usersRef = collection(db, "users")

    const unsub = onSnapshot(
      usersRef,
      (snapshot) => {
        const boardOnlyMembers: BoardOnlyMember[] = []

        snapshot.docs.forEach((doc) => {
          const data = doc.data()
          const boardAccess = data.boardOnlyAccess || []

          // Filter entries for this workspace
          const workspaceEntries = boardAccess.filter(
            (b: { workspaceId: string; projectId: string }) =>
              b.workspaceId === workspaceId
          )

          if (workspaceEntries.length > 0) {
            boardOnlyMembers.push({
              userId: doc.id,
              email: data.email,
              displayName: data.displayName,
              photoURL: data.customPhotoURL || data.photoURL,
              projectIds: workspaceEntries.map(
                (b: { workspaceId: string; projectId: string }) => b.projectId
              ),
            })
          }
        })

        setMembers(boardOnlyMembers)
        setLoading(false)
      },
      (err) => {
        console.error("[useBoardOnlyMembers] Error:", err)
        setError(err?.message ?? String(err))
        setLoading(false)
      }
    )

    return () => unsub()
  }, [workspaceId])

  return { members, loading, error }
}
