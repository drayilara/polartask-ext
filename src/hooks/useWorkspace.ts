import { useEffect, useState } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"

export type WorkspaceDoc = {
  id: string
  name?: string
  ownerId?: string
  memberIds?: string[]
  createdAt?: any
  updatedAt?: any
  [key: string]: any
}

export type UseWorkspaceReturn = {
  workspace: WorkspaceDoc | null
  loading: boolean
  error: string | null
}

export function useWorkspace(workspaceId: string | null | undefined): UseWorkspaceReturn {
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null)
  const [loading, setLoading] = useState<boolean>(!!workspaceId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!workspaceId) {
      setWorkspace(null)
      setLoading(false)
      return
    }

    setLoading(true)

    // Set up real-time listener
    const unsubscribe = onSnapshot(
      doc(db, "workspaces", workspaceId),
      (snap) => {
        if (snap.exists()) {
          setWorkspace({ id: snap.id, ...snap.data() } as WorkspaceDoc)
          setError(null)
        } else {
          setWorkspace(null)
          setError("Workspace not found")
        }
        setLoading(false)
      },
      (e) => {
        setError(e?.message ?? String(e))
        setLoading(false)
      }
    )

    // Cleanup listener on unmount or workspaceId change
    return () => unsubscribe()
  }, [workspaceId])

  return { workspace, loading, error }
}