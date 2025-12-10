// src/hooks/useProjects.ts
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  type Unsubscribe
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import {
  createProject as createProjectDb,
  setActiveProjectForWorkspaceMember,
  updateProject as updateProjectDb,
  deleteProject as deleteProjectDb,
  type ProjectDoc
} from "~/utils/db"
import type { BoardOnlyAccess } from "~/hooks/useUser"

export type UseProjectsReturn = {
  projects: ProjectDoc[]
  loading: boolean
  error: string | null
  isBoardOnlyUser: boolean
  createProject: (workspaceId: string, userId: string, name: string) => Promise<string>
  setActiveProject: (workspaceId: string, userId: string, projectId: string) => Promise<void>
  updateProject: (workspaceId: string, projectId: string, updates: { name?: string }) => Promise<void>
  deleteProject: (workspaceId: string, projectId: string) => Promise<void>
}

export function useProjects(
  workspaceId: string | null | undefined,
  boardOnlyAccess?: BoardOnlyAccess[]
): UseProjectsReturn {
  const [projects, setProjects] = useState<ProjectDoc[]>([])
  const [loading, setLoading] = useState<boolean>(!!workspaceId)
  const [error, setError] = useState<string | null>(null)

  // Compute allowed project IDs for board-only users
  const allowedProjectIds = useMemo(() => {
    if (!boardOnlyAccess || boardOnlyAccess.length === 0 || !workspaceId) {
      return null // null means no filtering (full access)
    }
    return boardOnlyAccess
      .filter(b => b.workspaceId === workspaceId)
      .map(b => b.projectId)
  }, [boardOnlyAccess, workspaceId])

  // Whether user is board-only for this workspace
  const isBoardOnlyUser = allowedProjectIds !== null && allowedProjectIds.length > 0

  useEffect(() => {
    if (!workspaceId) {
      setProjects([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let unsub: Unsubscribe | undefined

    try {
      const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
      const q = query(projectsRef, orderBy("order", "asc"))

      unsub = onSnapshot(
        q,
        (snapshot) => {
          let projectsData = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data()
          })) as ProjectDoc[]

          // Filter for board-only users
          if (allowedProjectIds !== null) {
            projectsData = projectsData.filter(p => allowedProjectIds.includes(p.id))
          }

          setProjects(projectsData)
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
  }, [workspaceId, allowedProjectIds])

  const createProject = useCallback(
    async (workspaceId: string, userId: string, name: string): Promise<string> => {
      try {
        const projectId = await createProjectDb(db, workspaceId, userId, name)
        return projectId
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  const setActiveProject = useCallback(
    async (workspaceId: string, userId: string, projectId: string): Promise<void> => {
      try {
        await setActiveProjectForWorkspaceMember(db, workspaceId, userId, projectId)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  const updateProject = useCallback(
    async (workspaceId: string, projectId: string, updates: { name?: string }): Promise<void> => {
      try {
        await updateProjectDb(db, workspaceId, projectId, updates)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  const deleteProject = useCallback(
    async (workspaceId: string, projectId: string): Promise<void> => {
      try {
        await deleteProjectDb(db, workspaceId, projectId)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    []
  )

  return {
    projects,
    loading,
    error,
    isBoardOnlyUser,
    createProject,
    setActiveProject,
    updateProject,
    deleteProject
  }
}
