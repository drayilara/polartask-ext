import { useEffect, useState } from "react"
import { collection, onSnapshot, query, where, type Unsubscribe, Timestamp } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type InviteDoc = {
  id: string
  workspaceId: string
  workspaceName: string | null
  inviterName: string | null
  inviterEmail: string | null
  email: string
  role: "member" | "admin"
  status: "pending" | "accepted" | "cancelled"
  createdAt: Timestamp
  expiresAt: Timestamp
}

export type UsePendingInvitesReturn = {
  invites: InviteDoc[]
  loading: boolean
  error: string | null
}

export function usePendingInvites(
  workspaceId: string | null | undefined
): UsePendingInvitesReturn {
  const [invites, setInvites] = useState<InviteDoc[]>([])
  const [loading, setLoading] = useState<boolean>(!!workspaceId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!workspaceId) {
      setInvites([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let unsub: Unsubscribe | undefined

    try {
      const invitesRef = collection(db, "invites")
      const q = query(
        invitesRef,
        where("workspaceId", "==", workspaceId),
        where("status", "==", "pending")
      )

      unsub = onSnapshot(
        q,
        (snapshot) => {
          const docs = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data()
          })) as InviteDoc[]
          setInvites(docs)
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
    invites,
    loading,
    error
  }
}
