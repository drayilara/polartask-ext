import { useEffect, useState } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { API_BASE_URL } from "~/constants/config"

export type WorkspaceDoc = {
  id: string
  name?: string
  ownerId?: string
  memberIds?: string[]
  plan?: "trial" | "plus" | "expired"
  trialEndsAt?: string
  stripe?: {
    customerId?: string
    subscriptionId?: string
    priceId?: string
    status?: string
    currentPeriodEnd?: string
  } | null
  createdAt?: any
  updatedAt?: any
  [key: string]: any
}

export type UseWorkspaceReturn = {
  workspace: WorkspaceDoc | null
  loading: boolean
  error: string | null
}

/**
 * Check if trial has expired and trigger marking as expired
 * Fire-and-forget call - Firestore listener will pick up changes
 */
async function checkTrialStatus(workspaceId: string) {
  try {
    await fetch(`${API_BASE_URL}/api/workspace/check-trial?workspaceId=${workspaceId}`)
  } catch (error) {
    // Silently fail - not critical if this check fails
    console.warn('[useWorkspace] Trial check failed:', error)
  }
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
          const workspaceData = { id: snap.id, ...snap.data() } as WorkspaceDoc
          setWorkspace(workspaceData)
          setError(null)

          // Check if trial needs to be auto-downgraded
          if (workspaceData.plan === 'trial') {
            checkTrialStatus(workspaceId)
          }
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