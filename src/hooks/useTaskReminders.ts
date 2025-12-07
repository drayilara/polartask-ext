import { useState, useEffect, useCallback } from "react"
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  type Firestore,
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import {
  createReminder,
  deleteReminder,
  type CreateReminderData,
} from "~/utils/db"
import type { Reminder } from "~/types/reminders"

interface UseTaskRemindersOptions {
  taskId: string | null
  userId: string | null
  workspaceId: string | null
  projectId: string | null
  taskTitle: string
  projectName: string
}

interface UseTaskRemindersReturn {
  reminders: Reminder[]
  isLoading: boolean
  error: string | null
  addReminder: (fireAt: Date) => Promise<void>
  removeReminder: (reminderId: string) => Promise<void>
  maxRemindersReached: boolean
}

const MAX_REMINDERS = 5

/**
 * Hook for managing task reminders with real-time updates
 * Provides CRUD operations and real-time listener for a specific task's reminders
 */
export function useTaskReminders({
  taskId,
  userId,
  workspaceId,
  projectId,
  taskTitle,
  projectName,
}: UseTaskRemindersOptions): UseTaskRemindersReturn {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Real-time listener for reminders
  useEffect(() => {
    // If no taskId yet (new task being created), return empty state
    if (!taskId || !userId) {
      setReminders([])
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    // Query for pending reminders for this task and user
    const remindersQuery = query(
      collection(db, "reminders"),
      where("taskId", "==", taskId),
      where("userId", "==", userId),
      where("status", "==", "pending"),
      orderBy("fireAt", "asc")
    )

    const unsubscribe = onSnapshot(
      remindersQuery,
      (snapshot) => {
        const reminderDocs = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Reminder[]

        setReminders(reminderDocs)
        setIsLoading(false)
      },
      (err) => {
        console.error("[useTaskReminders] Error fetching reminders:", err)
        setError("Failed to load reminders")
        setIsLoading(false)
      }
    )

    return () => unsubscribe()
  }, [taskId, userId])

  // Add a reminder
  const addReminder = useCallback(
    async (fireAt: Date) => {
      if (!taskId || !userId || !workspaceId || !projectId) {
        throw new Error("Cannot add reminder: missing required data")
      }

      if (reminders.length >= MAX_REMINDERS) {
        throw new Error("Maximum of 5 reminders per task reached")
      }

      setError(null)

      try {
        const data: CreateReminderData = {
          userId,
          workspaceId,
          taskId,
          projectId,
          taskTitle,
          projectName,
          fireAt,
          createdBy: userId,
        }

        await createReminder(db, data)
        // Real-time listener will update the state automatically
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to add reminder"
        setError(message)
        throw err
      }
    },
    [taskId, userId, workspaceId, projectId, taskTitle, projectName, reminders.length]
  )

  // Remove a reminder
  const removeReminder = useCallback(
    async (reminderId: string) => {
      setError(null)

      try {
        await deleteReminder(db, reminderId)
        // Real-time listener will update the state automatically
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to delete reminder"
        setError(message)
        throw err
      }
    },
    []
  )

  return {
    reminders,
    isLoading,
    error,
    addReminder,
    removeReminder,
    maxRemindersReached: reminders.length >= MAX_REMINDERS,
  }
}

/**
 * Hook for managing reminders during task creation (before task exists)
 * Stores reminders in local state until task is created
 */
interface PendingReminder {
  id: string
  fireAt: Date
}

interface UseNewTaskRemindersReturn {
  pendingReminders: PendingReminder[]
  addPendingReminder: (fireAt: Date) => void
  removePendingReminder: (id: string) => void
  clearPendingReminders: () => void
  maxRemindersReached: boolean
}

export function useNewTaskReminders(): UseNewTaskRemindersReturn {
  const [pendingReminders, setPendingReminders] = useState<PendingReminder[]>([])

  const addPendingReminder = useCallback((fireAt: Date) => {
    if (pendingReminders.length >= MAX_REMINDERS) {
      return // Silently ignore if max reached
    }

    const id = `pending_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    setPendingReminders((prev) => [...prev, { id, fireAt }])
  }, [pendingReminders.length])

  const removePendingReminder = useCallback((id: string) => {
    setPendingReminders((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const clearPendingReminders = useCallback(() => {
    setPendingReminders([])
  }, [])

  return {
    pendingReminders,
    addPendingReminder,
    removePendingReminder,
    clearPendingReminders,
    maxRemindersReached: pendingReminders.length >= MAX_REMINDERS,
  }
}

/**
 * Create all pending reminders after a task is created
 */
export async function createPendingReminders(
  db: Firestore,
  pendingReminders: PendingReminder[],
  taskData: {
    taskId: string
    userId: string
    workspaceId: string
    projectId: string
    taskTitle: string
    projectName: string
  }
): Promise<void> {
  const createPromises = pendingReminders.map((pending) =>
    createReminder(db, {
      userId: taskData.userId,
      workspaceId: taskData.workspaceId,
      taskId: taskData.taskId,
      projectId: taskData.projectId,
      taskTitle: taskData.taskTitle,
      projectName: taskData.projectName,
      fireAt: pending.fireAt,
      createdBy: taskData.userId,
    }).catch((err) => {
      console.error("[createPendingReminders] Failed to create reminder:", err)
      // Don't throw - continue creating other reminders
    })
  )

  await Promise.all(createPromises)
}
