import { useState, useEffect } from "react"
import { collection, query, orderBy, limit, onSnapshot, Timestamp } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { markNotificationAsRead, markAllNotificationsAsRead as dbMarkAllAsRead, deleteNotification as dbDeleteNotification } from "~/utils/db"
import type { NotificationDoc } from "~/types/notifications"

export function useNotifications(userId: string | null | undefined, workspaceId: string | null | undefined) {
  const [notifications, setNotifications] = useState<NotificationDoc[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!userId || !workspaceId) {
      setNotifications([])
      setUnreadCount(0)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    // Subscribe to user's notifications in workspace
    const notificationsRef = collection(db, `workspaces/${workspaceId}/members/${userId}/notifications`)
    const q = query(
      notificationsRef,
      orderBy("createdAt", "desc"),
      limit(50) // Limit to last 50 notifications
    )

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const notifDocs: NotificationDoc[] = snapshot.docs.map((doc) => {
          const data = doc.data()
          return {
            id: doc.id,
            type: data.type,
            taskId: data.taskId,
            taskTitle: data.taskTitle,
            projectId: data.projectId,
            workspaceId: data.workspaceId,
            actorId: data.actorId,
            actorName: data.actorName,
            changes: data.changes,
            read: data.read ?? false,
            createdAt: data.createdAt as Timestamp,
            eventId: data.eventId,
            metadata: data.metadata,
          } as NotificationDoc
        })

        setNotifications(notifDocs)
        setUnreadCount(notifDocs.filter((n) => !n.read).length)
        setLoading(false)
      },
      (err) => {
        console.error("[useNotifications] Error fetching notifications:", err)
        setError(err as Error)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [userId, workspaceId])

  // Mark a single notification as read
  const markAsRead = async (notificationId: string) => {
    if (!userId || !workspaceId) return

    try {
      await markNotificationAsRead(db, workspaceId, userId, notificationId)
      // Optimistic update
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch (error) {
      console.error("[useNotifications] Error marking notification as read:", error)
    }
  }

  // Mark all notifications as read
  const markAllAsRead = async () => {
    if (!userId || !workspaceId) return

    try {
      await dbMarkAllAsRead(db, workspaceId, userId)
      // Optimistic update
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch (error) {
      console.error("[useNotifications] Error marking all as read:", error)
    }
  }

  // Delete a notification
  const deleteNotification = async (notificationId: string) => {
    if (!userId || !workspaceId) return

    try {
      await dbDeleteNotification(db, workspaceId, userId, notificationId)
      // Optimistic update
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId))
      setUnreadCount((prev) => {
        const notif = notifications.find((n) => n.id === notificationId)
        return notif && !notif.read ? Math.max(0, prev - 1) : prev
      })
    } catch (error) {
      console.error("[useNotifications] Error deleting notification:", error)
    }
  }

  return {
    notifications,
    unreadCount,
    hasUnread: unreadCount > 0,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  }
}
