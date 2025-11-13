// src/hooks/useTasks.ts
import { useCallback, useEffect, useState, useMemo } from "react"
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import {
  createTask as createTaskDb,
  updateTask as updateTaskDb,
  deleteTask as deleteTaskDb,
  moveTask as moveTaskDb,
  type TaskDoc,
  type TaskStatus,
  type TaskPriority,
  type StatusDefinition
} from "~/utils/db"

export type TasksByStatus = Record<string, TaskDoc[]>

export type CreateTaskArgs = {
  userId: string
  title: string
  description?: string
  priority?: TaskPriority
  status?: TaskStatus
  color?: string | null
  startDate?: Date | null
  startTime?: string | null
  endDate?: Date | null
  endTime?: string | null
  assignees?: string[]
  tags?: string[]
  subtasks?: import("~/utils/db").SubtaskDoc[]
  links?: import("~/utils/db").LinkDoc[]
  mailAttachments?: import("~/utils/db").MailAttachmentDoc[]
}

export type UseTasksReturn = {
  tasks: TaskDoc[]
  tasksByStatus: TasksByStatus
  loading: boolean
  error: string | null
  createTask: (args: CreateTaskArgs) => Promise<string>
  updateTask: (taskId: string, updates: Partial<TaskDoc>) => Promise<void>
  deleteTask: (taskId: string) => Promise<void>
  moveTask: (taskId: string, newStatus: TaskStatus, newOrder: number) => Promise<void>
}

export function useTasks(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined,
  statuses: StatusDefinition[]
): UseTasksReturn {
  const [tasks, setTasks] = useState<TaskDoc[]>([])
  const [loading, setLoading] = useState<boolean>(!!workspaceId && !!projectId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!workspaceId || !projectId) {
      setTasks([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let unsub: Unsubscribe | undefined

    try {
      const tasksRef = collection(
        db,
        `workspaces/${workspaceId}/projects/${projectId}/tasks`
      )
      // Query without orderBy to avoid Firestore index requirement
      const q = query(
        tasksRef,
        where("isArchived", "==", false)
      )

      unsub = onSnapshot(
        q,
        (snapshot) => {
          const tasksData = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data()
          })) as TaskDoc[]
          setTasks(tasksData)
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
  }, [workspaceId, projectId])

  // Group tasks by status dynamically and sort by order
  const tasksByStatus: TasksByStatus = useMemo(() => {
    const grouped: TasksByStatus = {}

    // Create a bucket for each status
    statuses.forEach((status) => {
      grouped[status.id] = tasks
        .filter((t) => t.status === status.id)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    })

    return grouped
  }, [tasks, statuses])

  const createTask = useCallback(
    async (args: CreateTaskArgs): Promise<string> => {
      if (!workspaceId || !projectId) {
        throw new Error("Workspace and project required")
      }

      try {
        const taskId = await createTaskDb(db, {
          workspaceId,
          projectId,
          userId: args.userId,
          title: args.title,
          description: args.description,
          priority: args.priority,
          status: args.status,
          startDate: args.startDate || null,
          startTime: args.startTime || null,
          endDate: args.endDate || null,
          endTime: args.endTime || null,
          assignees: args.assignees || [],
          tags: args.tags || [],
          subtasks: args.subtasks || [],
          links: args.links || [],
          mailAttachments: args.mailAttachments || []
        })
        return taskId
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    [workspaceId, projectId]
  )

  const updateTask = useCallback(
    async (taskId: string, updates: Partial<TaskDoc>): Promise<void> => {
      if (!workspaceId || !projectId) {
        throw new Error("Workspace and project required")
      }

      try {
        await updateTaskDb(db, workspaceId, projectId, taskId, updates)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    [workspaceId, projectId]
  )

  const deleteTask = useCallback(
    async (taskId: string): Promise<void> => {
      if (!workspaceId || !projectId) {
        throw new Error("Workspace and project required")
      }

      try {
        await deleteTaskDb(db, workspaceId, projectId, taskId)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    [workspaceId, projectId]
  )

  const moveTask = useCallback(
    async (
      taskId: string,
      newStatus: TaskStatus,
      newOrder: number
    ): Promise<void> => {
      if (!workspaceId || !projectId) {
        throw new Error("Workspace and project required")
      }

      try {
        await moveTaskDb(db, workspaceId, projectId, taskId, newStatus, newOrder)
      } catch (err: any) {
        setError(err?.message ?? String(err))
        throw err
      }
    },
    [workspaceId, projectId]
  )

  return {
    tasks,
    tasksByStatus,
    loading,
    error,
    createTask,
    updateTask,
    deleteTask,
    moveTask
  }
}
