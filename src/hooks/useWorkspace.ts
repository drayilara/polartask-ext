import { useEffect, useState } from "react"
import { doc, getDoc } from "firebase/firestore"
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
    getDoc(doc(db, "workspaces", workspaceId))
      .then((snap) => {
        if (snap.exists()) {
          setWorkspace({ id: snap.id, ...snap.data() } as WorkspaceDoc)
        } else {
          setWorkspace(null)
          setError("Workspace not found")
        }
      })
      .catch((e: any) => {
        setError(e?.message ?? String(e))
      })
      .finally(() => setLoading(false))
  }, [workspaceId])

  return { workspace, loading, error }
}