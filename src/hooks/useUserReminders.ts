import { useState, useEffect, useCallback } from "react"
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import { deleteReminder } from "~/utils/db"
import type { Reminder } from "~/types/reminders"

interface UseUserRemindersReturn {
  reminders: Reminder[]
  isLoading: boolean
  error: string | null
  removeReminder: (reminderId: string) => Promise<void>
}

/**
 * Hook for fetching all pending reminders for a user across all tasks
 * Provides real-time updates via Firestore listener
 */
export function useUserReminders(
  workspaceId: string | null | undefined,
  userId: string | null | undefined
): UseUserRemindersReturn {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Real-time listener for user's pending reminders
  useEffect(() => {
    if (!workspaceId || !userId) {
      setReminders([])
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    // Query for all pending reminders for this user in this workspace
    const remindersQuery = query(
      collection(db, "reminders"),
      where("userId", "==", userId),
      where("workspaceId", "==", workspaceId),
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
        console.error("[useUserReminders] Error fetching reminders:", err)
        setError("Failed to load reminders")
        setIsLoading(false)
      }
    )

    return () => unsubscribe()
  }, [workspaceId, userId])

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
    removeReminder,
  }
}
