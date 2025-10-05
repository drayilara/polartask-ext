// src/hooks/useWorkspaceMembers.ts
import { useEffect, useState } from "react"
import { collection, onSnapshot, query, type Unsubscribe } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type WorkspaceMember = {
  userId: string
  role: "owner" | "admin" | "member"
  joinedAt: any
  displayName?: string
  email?: string
  photoURL?: string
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

    let unsub: Unsubscribe | undefined

    try {
      const membersRef = collection(db, `workspaces/${workspaceId}/members`)
      const q = query(membersRef)

      unsub = onSnapshot(
        q,
        async (snapshot) => {
          // Fetch user details for all members in parallel
          const memberPromises = snapshot.docs.map(async (docSnap) => {
            const memberData = docSnap.data() as WorkspaceMember

            try {
              const { getDoc, doc } = await import("firebase/firestore")
              const userDocRef = await getDoc(doc(db, "users", memberData.userId))

              if (userDocRef.exists()) {
                const userData = userDocRef.data()
                return {
                  ...memberData,
                  displayName: userData?.displayName || userData?.email || memberData.userId,
                  email: userData?.email,
                  photoURL: userData?.photoURL
                } as WorkspaceMember
              } else {
                return memberData
              }
            } catch (err) {
              console.error("Error fetching user data:", err)
              return memberData
            }
          })

          const membersData = await Promise.all(memberPromises)
          setMembers(membersData)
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
      if (unsub) unsub()
    }
  }, [workspaceId])

  return {
    members,
    loading,
    error
  }
}
