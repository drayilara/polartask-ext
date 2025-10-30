// src/hooks/useWorkspaces.ts
import { useCallback, useEffect, useState } from "react"
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  type Unsubscribe
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import {
  createWorkspace as createWorkspaceDb,
  updateWorkspace as updateWorkspaceDb,
  deleteWorkspace as deleteWorkspaceDb,
  setActiveWorkspaceForUser as setActiveWorkspaceDb
} from "~/utils/db"

export type WorkspaceWithRole = {
  id: string
  name: string
  ownerUid: string
  createdAt: any
  updatedAt: any
  role: "owner" | "admin" | "member"
}

export type UseWorkspacesReturn = {
  workspaces: WorkspaceWithRole[]
  loading: boolean
  error: string | null
  createWorkspace: (userId: string, name: string) => Promise<string>
  updateWorkspace: (workspaceId: string, updates: { name?: string }) => Promise<void>
  deleteWorkspace: (workspaceId: string, userId: string) => Promise<void>
  switchWorkspace: (userId: string, workspaceId: string) => Promise<void>
}

export function useWorkspaces(userId: string | null | undefined): UseWorkspacesReturn {
  const [workspaces, setWorkspaces] = useState<WorkspaceWithRole[]>([])
  const [loading, setLoading] = useState<boolean>(!!userId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) {
      setWorkspaces([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let membershipsUnsub: Unsubscribe | undefined
    const workspaceUnsubMap = new Map<string, Unsubscribe>()

    // Track membership data (role) separately from workspace data
    const membershipData = new Map<string, { role: "owner" | "admin" | "member" }>()
    const workspaceData = new Map<string, { id: string; name: string; ownerUid: string; createdAt: any; updatedAt: any }>()

    const updateWorkspaces = () => {
      const combinedWorkspaces: WorkspaceWithRole[] = []
      membershipData.forEach((membership, workspaceId) => {
        const workspace = workspaceData.get(workspaceId)
        if (workspace) {
          combinedWorkspaces.push({
            ...workspace,
            role: membership.role
          })
        }
      })
      setWorkspaces(combinedWorkspaces)
    }

    try {
      const membershipsRef = collection(db, "memberships")
      const q = query(membershipsRef, where("userId", "==", userId))

      // Listen to user's memberships
      membershipsUnsub = onSnapshot(
        q,
        (snapshot) => {
          const currentWorkspaceIds = new Set<string>()

          // Update membership data
          snapshot.docs.forEach((docSnap) => {
            const data = docSnap.data()
            const workspaceId = data.workspaceId
            currentWorkspaceIds.add(workspaceId)

            membershipData.set(workspaceId, {
              role: data.role
            })

            // Set up real-time listener for this workspace if not already set up
            if (!workspaceUnsubMap.has(workspaceId)) {
              const workspaceUnsub = onSnapshot(
                doc(db, "workspaces", workspaceId),
                (workspaceSnap) => {
                  if (workspaceSnap.exists()) {
                    const wsData = workspaceSnap.data()
                    workspaceData.set(workspaceId, {
                      id: workspaceSnap.id,
                      name: wsData?.name || "Untitled Workspace",
                      ownerUid: wsData?.ownerUid || "",
                      createdAt: wsData?.createdAt,
                      updatedAt: wsData?.updatedAt
                    })
                  } else {
                    workspaceData.delete(workspaceId)
                  }
                  updateWorkspaces()
                },
                (err) => {
                  console.error(`Error listening to workspace ${workspaceId}:`, err)
                  workspaceData.delete(workspaceId)
                  updateWorkspaces()
                }
              )
              workspaceUnsubMap.set(workspaceId, workspaceUnsub)
            }
          })

          // Clean up listeners for removed workspaces
          workspaceUnsubMap.forEach((unsub, workspaceId) => {
            if (!currentWorkspaceIds.has(workspaceId)) {
              unsub()
              workspaceUnsubMap.delete(workspaceId)
              membershipData.delete(workspaceId)
              workspaceData.delete(workspaceId)
            }
          })

          updateWorkspaces()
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
      if (membershipsUnsub) membershipsUnsub()
      workspaceUnsubMap.forEach((unsub) => unsub())
      workspaceUnsubMap.clear()
    }
  }, [userId])

  const createWorkspace = useCallback(
    async (userId: string, name: string): Promise<string> => {
      try {
        const workspaceId = await createWorkspaceDb(db, userId, name)
        return workspaceId
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  const updateWorkspace = useCallback(
    async (workspaceId: string, updates: { name?: string }): Promise<void> => {
      try {
        await updateWorkspaceDb(db, workspaceId, updates)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  const deleteWorkspace = useCallback(
    async (workspaceId: string, userId: string): Promise<void> => {
      try {
        await deleteWorkspaceDb(db, workspaceId, userId)
      } catch (err: any) {
        // Don't set error state - let Dashboard handle it with toast
        throw err
      }
    },
    []
  )

  const switchWorkspace = useCallback(
    async (userId: string, workspaceId: string): Promise<void> => {
      try {
        await setActiveWorkspaceDb(db, userId, workspaceId)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  return {
    workspaces,
    loading,
    error,
    createWorkspace,
    updateWorkspace,
    deleteWorkspace,
    switchWorkspace
  }
}
