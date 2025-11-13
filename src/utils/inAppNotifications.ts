import { db } from "./firebase"
import { createInAppNotification } from "./db"
import type { InAppNotificationType, ChangeDetail } from "~/types/notifications"

/**
 * Log a task notification to Firestore for in-app display
 * All users receive notifications - no preference checking
 */
export async function logTaskNotification(
  userId: string,
  notificationType: InAppNotificationType,
  data: {
    taskId: string
    taskTitle: string
    projectId: string
    workspaceId: string
    actorId?: string
    actorName?: string
    changes?: ChangeDetail[]
    metadata?: Record<string, any>
  }
): Promise<void> {
  console.log('[logTaskNotification] START', {
    userId,
    notificationType,
    taskId: data.taskId,
    taskTitle: data.taskTitle,
    projectId: data.projectId,
    workspaceId: data.workspaceId,
    actorId: data.actorId,
    actorName: data.actorName
  })

  try {
    // Generate deterministic eventId for idempotency
    const timestamp = Date.now()
    const eventId = `${data.taskId}:${notificationType}:${timestamp}`

    console.log('[logTaskNotification] Creating notification', {
      userId,
      type: notificationType,
      eventId,
      taskId: data.taskId,
      taskTitle: data.taskTitle,
      projectId: data.projectId,
      workspaceId: data.workspaceId
    })

    // Create notification
    await createInAppNotification(db, data.workspaceId, userId, {
      type: notificationType,
      taskId: data.taskId,
      taskTitle: data.taskTitle,
      projectId: data.projectId,
      workspaceId: data.workspaceId,
      actorId: data.actorId,
      actorName: data.actorName,
      changes: data.changes,
      eventId,
      metadata: data.metadata
    })

    console.log(`[logTaskNotification] SUCCESS - Created ${notificationType} notification for user ${userId}`)
  } catch (error) {
    // Log error but don't throw - notifications should never block the main flow
    console.error("[logTaskNotification] ERROR:", error, {
      userId,
      notificationType,
      taskId: data.taskId,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorCode: (error as any)?.code,
      errorStack: error instanceof Error ? error.stack : undefined
    })
  }
}

/**
 * Log notifications for multiple users (batch operation)
 */
export async function logTaskNotifications(
  userIds: string[],
  notificationType: InAppNotificationType,
  data: {
    taskId: string
    taskTitle: string
    projectId: string
    workspaceId: string
    actorId?: string
    actorName?: string
    changes?: ChangeDetail[]
    metadata?: Record<string, any>
  }
): Promise<void> {
  // Fire all notifications in parallel (non-blocking)
  const promises = userIds.map((userId) =>
    logTaskNotification(userId, notificationType, data)
  )

  await Promise.allSettled(promises)
}
