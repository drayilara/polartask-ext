import { doc, updateDoc, getDoc } from "firebase/firestore"
import { db } from "./firebase"
import { logTaskNotification } from "./inAppNotifications"

// In-memory tracking of recent comment notifications (resets on extension reload)
const recentNotifications = new Map<string, {
  notificationId: string
  timestamp: number
  count: number
}>()

const AGGREGATION_WINDOW_MS = 90000 // 90 seconds

/**
 * Create a comment notification with aggregation support
 * If multiple comments from same user on same task within 90s, updates existing notification
 * Otherwise creates new notification
 */
export async function createCommentNotificationWithAggregation(
  userId: string,
  taskId: string,
  workspaceId: string,
  notificationType: "task_comment_added",
  data: {
    taskId: string
    taskTitle: string
    projectId: string
    workspaceId: string
    actorId?: string
    actorName?: string
    metadata?: Record<string, any>
  }
): Promise<void> {
  const key = `${userId}:${taskId}:${data.actorId}:task_comment_added`
  const recent = recentNotifications.get(key)
  const now = Date.now()

  // Check if we should aggregate
  if (recent && (now - recent.timestamp) < AGGREGATION_WINDOW_MS) {
    console.log(`[notificationAggregation] Aggregating comment notification (count: ${recent.count + 1})`)

    // Update existing notification
    const newCount = recent.count + 1

    try {
      // Find and update the notification document
      const notificationRef = doc(
        db,
        `workspaces/${workspaceId}/members/${userId}/notifications/${recent.notificationId}`
      )

      const notificationSnap = await getDoc(notificationRef)
      if (notificationSnap.exists()) {
        await updateDoc(notificationRef, {
          "metadata.commentCount": newCount
        })

        // Update in-memory tracker
        recentNotifications.set(key, {
          notificationId: recent.notificationId,
          timestamp: recent.timestamp, // Keep original timestamp
          count: newCount
        })

        console.log(`[notificationAggregation] Updated notification ${recent.notificationId} with count ${newCount}`)
      } else {
        // Notification was deleted or doesn't exist, create new one
        console.log("[notificationAggregation] Previous notification not found, creating new one")
        await createNewCommentNotification(userId, taskId, workspaceId, notificationType, data, key, now)
      }
    } catch (error) {
      console.error("[notificationAggregation] Failed to update notification:", error)
      // Fall back to creating new notification
      await createNewCommentNotification(userId, taskId, workspaceId, notificationType, data, key, now)
    }
  } else {
    // Create new notification
    await createNewCommentNotification(userId, taskId, workspaceId, notificationType, data, key, now)
  }

  // Garbage collection: clean up old entries
  cleanupOldEntries(now)
}

/**
 * Create a new comment notification and track it for aggregation
 */
async function createNewCommentNotification(
  userId: string,
  taskId: string,
  workspaceId: string,
  notificationType: "task_comment_added",
  data: {
    taskId: string
    taskTitle: string
    projectId: string
    workspaceId: string
    actorId?: string
    actorName?: string
    metadata?: Record<string, any>
  },
  trackingKey: string,
  timestamp: number
): Promise<void> {
  // Generate notification ID deterministically
  const eventId = `${taskId}:${notificationType}:${timestamp}`

  // Add commentCount to metadata
  const metadata = {
    ...data.metadata,
    commentCount: 1
  }

  // Create notification
  await logTaskNotification(userId, notificationType, {
    ...data,
    metadata
  })

  // Extract notification ID from eventId (simplified approach)
  // In production, createInAppNotification should return the ID
  const notificationId = eventId

  // Track for aggregation
  recentNotifications.set(trackingKey, {
    notificationId,
    timestamp,
    count: 1
  })

  console.log(`[notificationAggregation] Created new notification ${notificationId}`)
}

/**
 * Clean up old entries from in-memory tracker
 */
function cleanupOldEntries(now: number): void {
  for (const [key, value] of recentNotifications.entries()) {
    if (now - value.timestamp > AGGREGATION_WINDOW_MS) {
      recentNotifications.delete(key)
    }
  }
}

/**
 * Clear all tracked notifications (useful for testing/debugging)
 */
export function clearNotificationTracking(): void {
  recentNotifications.clear()
  console.log("[notificationAggregation] Cleared all tracking data")
}
