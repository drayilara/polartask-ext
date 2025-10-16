// src/hooks/useMyTasks.ts
import { useEffect, useState } from "react"
import {
  collection,
  collectionGroup,
  onSnapshot,
  query,
  where,
  type Unsubscribe
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { TaskDoc } from "~/utils/db"

export type TasksByDateSection = {
  overdue: TaskDoc[]
  today: TaskDoc[]
  upcoming: TaskDoc[]
  later: TaskDoc[]
  noDate: TaskDoc[]
}

export type UseMyTasksReturn = {
  tasksByDate: TasksByDateSection
  loading: boolean
  error: string | null
}

function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  )
}

function getDateSection(endDate: any): keyof TasksByDateSection {
  if (!endDate) return "noDate"

  const dueDate = endDate.toDate ? endDate.toDate() : new Date(endDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const dueDateStart = new Date(dueDate)
  dueDateStart.setHours(0, 0, 0, 0)

  // Overdue: before today
  if (dueDateStart < today) return "overdue"

  // Today: same day as today
  if (isSameDay(dueDateStart, today)) return "today"

  // Upcoming: within next 7 days (not including today)
  const sevenDaysFromNow = new Date(today)
  sevenDaysFromNow.setDate(today.getDate() + 7)

  if (dueDateStart <= sevenDaysFromNow) return "upcoming"

  // Later: more than 7 days away
  return "later"
}

export function useMyTasks(
  workspaceId: string | null | undefined,
  userId: string | null | undefined,
  showCompleted: boolean = false
): UseMyTasksReturn {
  const [tasksByDate, setTasksByDate] = useState<TasksByDateSection>({
    overdue: [],
    today: [],
    upcoming: [],
    later: [],
    noDate: []
  })
  const [loading, setLoading] = useState<boolean>(!!workspaceId && !!userId)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!workspaceId || !userId) {
      setTasksByDate({
        overdue: [],
        today: [],
        upcoming: [],
        later: [],
        noDate: []
      })
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let unsub: Unsubscribe | undefined

    try {
      // Use collectionGroup to query across all projects in the workspace
      const tasksRef = collectionGroup(db, "tasks")
      const q = query(
        tasksRef,
        where("workspaceId", "==", workspaceId),
        where("assignees", "array-contains", userId),
        where("isArchived", "==", false)
      )

      unsub = onSnapshot(
        q,
        (snapshot) => {
          const tasksData = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data()
          })) as TaskDoc[]

          // Group tasks by date section
          const grouped: TasksByDateSection = {
            overdue: [],
            today: [],
            upcoming: [],
            later: [],
            noDate: []
          }

          // Filter tasks based on showCompleted flag
          const activeTasks = showCompleted
            ? tasksData
            : tasksData.filter(task => task.status !== "done")

          activeTasks.forEach((task) => {
            const section = getDateSection(task.endDate)
            grouped[section].push(task)
          })

          // Sort each section by due date (earliest first), then by priority
          const priorityWeight = { urgent: 0, high: 1, normal: 2, low: 3 }

          Object.keys(grouped).forEach((key) => {
            const sectionKey = key as keyof TasksByDateSection
            grouped[sectionKey].sort((a, b) => {
              // First sort by due date
              if (a.endDate && b.endDate) {
                const dateA = a.endDate.toDate ? a.endDate.toDate() : new Date(a.endDate)
                const dateB = b.endDate.toDate ? b.endDate.toDate() : new Date(b.endDate)
                const dateDiff = dateA.getTime() - dateB.getTime()
                if (dateDiff !== 0) return dateDiff
              } else if (a.endDate) {
                return -1
              } else if (b.endDate) {
                return 1
              }

              // Then by priority
              return priorityWeight[a.priority] - priorityWeight[b.priority]
            })
          })

          setTasksByDate(grouped)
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
  }, [workspaceId, userId, showCompleted])

  return {
    tasksByDate,
    loading,
    error
  }
}
