import { doc, getDoc } from "firebase/firestore"
import { db } from "./firebase"
import type { ChangeDetail } from "./taskAssignmentEmailHtml"
import type { TaskDoc } from "./db"
import { logTaskNotification } from "./inAppNotifications"

export type EmailNotificationType =
  | "onAssignedToTask"
  | "onRemovedFromTask"
  | "onCreatedTaskCompleted"
  | "onAssignedTaskCompleted"
  | "onAssignedTaskUpdated"
  | "onCommentAdded"           // New comment on followed task
  | "onMentionInComment"       // User @mentioned in comment
  | "onMentionInDescription"   // User @mentioned in task description
  | "onTaskDueSoon"            // Task due tomorrow reminder
  | "onTaskOverdue"            // Task past due reminder

/**
 * Check if a user should receive an email notification for a specific event
 * Checks both the master toggle (notifications.email.enabled) and the specific preference
 */
export async function shouldSendEmailNotification(
  userId: string,
  notificationType: EmailNotificationType
): Promise<boolean> {
  try {
    const userDoc = await getDoc(doc(db, "users", userId))
    if (!userDoc.exists()) {
      return false
    }
    const userData = userDoc.data()
    const notifications = userData?.notifications

    // Backward compatibility: check old emailNotificationsEnabled field
    if (notifications === undefined && userData?.emailNotificationsEnabled !== undefined) {
      return userData.emailNotificationsEnabled
    }

    // Check master toggle first
    if (!notifications?.email?.enabled) {
      return false
    }

    // Check specific preference, default to true if not set
    return notifications?.email?.[notificationType] ?? true
  } catch (error) {
    console.error("[taskNotifications] Error fetching notification preference:", error)
    return false
  }
}

/**
 * Detect which assignees were added and removed
 */
export function detectAssigneeChanges(
  oldAssignees: string[],
  newAssignees: string[]
): { added: string[]; removed: string[] } {
  const oldSet = new Set(oldAssignees || [])
  const newSet = new Set(newAssignees || [])

  const added = newAssignees.filter((id) => !oldSet.has(id))
  const removed = oldAssignees.filter((id) => !newSet.has(id))

  return { added, removed }
}

/**
 * Detect what changed in a task update
 * Returns array of changes with old and new values
 */
export function detectTaskChanges(
  oldTask: Partial<TaskDoc> | null,
  newTask: Partial<TaskDoc>
): ChangeDetail[] {
  if (!oldTask) return []

  const changes: ChangeDetail[] = []

  // Helper to format dates
  const formatDate = (date: any): string => {
    if (!date) return ""
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    } catch {
      return String(date)
    }
  }

  // Title changed
  if (newTask.title !== undefined && oldTask.title !== newTask.title) {
    changes.push({
      field: "title",
      oldValue: oldTask.title || "",
      newValue: newTask.title || "",
      type: "changed"
    })
  }

  // Description changed
  if (newTask.description !== undefined && oldTask.description !== newTask.description) {
    changes.push({
      field: "description",
      oldValue: oldTask.description || "",
      newValue: newTask.description || "",
      type: "changed"
    })
  }

  // Priority changed
  if (newTask.priority !== undefined && oldTask.priority !== newTask.priority) {
    changes.push({
      field: "priority",
      oldValue: oldTask.priority ? oldTask.priority.charAt(0).toUpperCase() + oldTask.priority.slice(1) : "Normal",
      newValue: newTask.priority ? newTask.priority.charAt(0).toUpperCase() + newTask.priority.slice(1) : "Normal",
      type: "changed"
    })
  }

  // Start date changed
  if (newTask.startDate !== undefined) {
    const oldDate = formatDate(oldTask.startDate)
    const newDate = formatDate(newTask.startDate)
    if (oldDate !== newDate) {
      changes.push({
        field: "startDate",
        oldValue: oldDate || "None",
        newValue: newDate || "None",
        type: "changed"
      })
    }
  }

  // Start time changed
  if (newTask.startTime !== undefined && oldTask.startTime !== newTask.startTime) {
    changes.push({
      field: "startTime",
      oldValue: oldTask.startTime || "None",
      newValue: newTask.startTime || "None",
      type: "changed"
    })
  }

  // End date changed
  if (newTask.endDate !== undefined) {
    const oldDate = formatDate(oldTask.endDate)
    const newDate = formatDate(newTask.endDate)
    if (oldDate !== newDate) {
      changes.push({
        field: "endDate",
        oldValue: oldDate || "None",
        newValue: newDate || "None",
        type: "changed"
      })
    }
  }

  // End time changed
  if (newTask.endTime !== undefined && oldTask.endTime !== newTask.endTime) {
    changes.push({
      field: "endTime",
      oldValue: oldTask.endTime || "None",
      newValue: newTask.endTime || "None",
      type: "changed"
    })
  }

  // Color changed
  if (newTask.color !== undefined && oldTask.color !== newTask.color) {
    changes.push({
      field: "color",
      oldValue: oldTask.color || "None",
      newValue: newTask.color || "None",
      type: "changed"
    })
  }

  // Tags changed
  if (newTask.tags !== undefined) {
    const oldTags = new Set(oldTask.tags || [])
    const newTags = new Set(newTask.tags || [])

    const addedTags = newTask.tags.filter((tag) => !oldTags.has(tag))
    const removedTags = (oldTask.tags || []).filter((tag) => !newTags.has(tag))

    addedTags.forEach((tag) => {
      changes.push({
        field: "tags",
        oldValue: "",
        newValue: tag,
        type: "added"
      })
    })

    removedTags.forEach((tag) => {
      changes.push({
        field: "tags",
        oldValue: tag,
        newValue: "",
        type: "removed"
      })
    })
  }

  // Subtasks changed
  if (newTask.subtasks !== undefined) {
    const oldSubtasks = oldTask.subtasks || []
    const newSubtasks = newTask.subtasks || []

    if (oldSubtasks.length !== newSubtasks.length) {
      const diff = newSubtasks.length - oldSubtasks.length
      if (diff > 0) {
        changes.push({
          field: "subtasks",
          oldValue: "",
          newValue: `${diff} subtask${diff > 1 ? "s" : ""}`,
          type: "added"
        })
      } else {
        changes.push({
          field: "subtasks",
          oldValue: `${Math.abs(diff)} subtask${Math.abs(diff) > 1 ? "s" : ""}`,
          newValue: "",
          type: "removed"
        })
      }
    }
  }

  // Links changed
  if (newTask.links !== undefined) {
    const oldLinks = oldTask.links || []
    const newLinks = newTask.links || []

    if (oldLinks.length !== newLinks.length) {
      const diff = newLinks.length - oldLinks.length
      if (diff > 0) {
        changes.push({
          field: "links",
          oldValue: "",
          newValue: `${diff} link${diff > 1 ? "s" : ""}`,
          type: "added"
        })
      } else {
        changes.push({
          field: "links",
          oldValue: `${Math.abs(diff)} link${Math.abs(diff) > 1 ? "s" : ""}`,
          newValue: "",
          type: "removed"
        })
      }
    }
  }

  return changes
}

/**
 * Send task assignment notifications
 */
export async function sendAssignmentNotifications({
  assignerName,
  assignerUserId,
  taskId,
  taskTitle,
  taskDescription,
  projectId,
  priority,
  dueDate,
  notificationType,
  recipientUserIds,
  workspaceId,
}: {
  assignerName: string
  assignerUserId: string
  taskId: string
  taskTitle: string
  taskDescription?: string | null
  projectId: string
  priority?: string | null
  dueDate?: string | null
  notificationType: "assigned" | "removed"
  recipientUserIds: string[]
  workspaceId: string
}): Promise<void> {
  if (recipientUserIds.length === 0) {
    return
  }

  for (let i = 0; i < recipientUserIds.length; i++) {
    const userId = recipientUserIds[i]
    try {
      // Skip if notifying themselves
      if (userId === assignerUserId) {
        continue
      }

      // Create in-app notification (independent of email preferences, non-blocking)
      console.log('[sendAssignmentNotifications] Attempting in-app notification', {
        userId,
        notificationType: notificationType === "assigned" ? "task_assigned" : "task_removed",
        taskId,
        taskTitle,
        projectId,
        workspaceId
      })

      logTaskNotification(
        userId,
        notificationType === "assigned" ? "task_assigned" : "task_removed",
        {
          taskId,
          taskTitle,
          projectId,
          workspaceId,
          actorId: assignerUserId,
          actorName: assignerName,
        }
      ).catch((error) => {
        console.error("[sendAssignmentNotifications] In-app notification FAILED:", error, {
          userId,
          taskId,
          taskTitle,
          errorMessage: error instanceof Error ? error.message : String(error),
          errorCode: (error as any)?.code
        })
      })

      // Check notification preference based on type
      const emailNotificationType: EmailNotificationType =
        notificationType === "assigned" ? "onAssignedToTask" : "onRemovedFromTask"

      const shouldNotify = await shouldSendEmailNotification(userId, emailNotificationType)
      if (!shouldNotify) {
        console.log(`[taskNotifications] User ${userId} has ${emailNotificationType} disabled, skipping email`)
        continue
      }

      // Fetch user details
      const userDoc = await getDoc(doc(db, "users", userId))
      if (!userDoc.exists()) {
        console.warn(`[taskNotifications] User ${userId} not found, skipping`)
        continue
      }

      const userData = userDoc.data()
      const recipientEmail = userData?.email

      if (!recipientEmail) {
        console.warn(`[taskNotifications] User ${userId} has no email, skipping`)
        continue
      }

      // Send message to background script
      chrome.runtime.sendMessage({
        type: "SEND_TASK_NOTIFICATION",
        payload: {
          recipientEmail,
          assignerName,
          taskTitle,
          taskDescription,
          priority,
          dueDate,
          notificationType,
        },
      })

      console.log(`[taskNotifications] Sent ${notificationType} notification to ${recipientEmail}`)

      // Rate limit: wait 500ms before next email (2 requests/second max)
      if (i < recipientUserIds.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } catch (error) {
      console.error(`[taskNotifications] Failed to send notification to user ${userId}:`, error)
      // Continue with next user
    }
  }
}

/**
 * Send task completion notifications
 */
export async function sendTaskCompletionNotifications({
  completerName,
  completerUserId,
  creatorUserId,
  assigneeUserIds,
  taskId,
  taskTitle,
  taskDescription,
  projectId,
  priority,
  workspaceId,
}: {
  completerName: string
  completerUserId: string
  creatorUserId: string
  assigneeUserIds: string[]
  taskId: string
  taskTitle: string
  taskDescription?: string | null
  projectId: string
  priority?: string | null
  workspaceId: string
}): Promise<void> {
  const recipients: Array<{ userId: string; recipientType: "creator" | "assignee" }> = []

  // Notify creator (if not the completer)
  if (creatorUserId && creatorUserId !== completerUserId) {
    recipients.push({ userId: creatorUserId, recipientType: "creator" })
  }

  // Notify assignees (if not the completer)
  assigneeUserIds.forEach((userId) => {
    if (userId !== completerUserId && userId !== creatorUserId) {
      recipients.push({ userId, recipientType: "assignee" })
    }
  })

  if (recipients.length === 0) {
    return
  }

  for (let i = 0; i < recipients.length; i++) {
    const { userId, recipientType } = recipients[i]
    try {
      // Create in-app notification (independent of email preferences, non-blocking)
      console.log('[sendTaskCompletionNotifications] Attempting in-app notification', {
        userId,
        notificationType: "task_completed",
        taskId,
        taskTitle,
        projectId,
        workspaceId,
        recipientType
      })

      logTaskNotification(
        userId,
        "task_completed",
        {
          taskId,
          taskTitle,
          projectId,
          workspaceId,
          actorId: completerUserId,
          actorName: completerName,
          metadata: { recipientType }
        }
      ).catch((error) => {
        console.error("[sendTaskCompletionNotifications] In-app notification FAILED:", error, {
          userId,
          taskId,
          taskTitle,
          recipientType,
          errorMessage: error instanceof Error ? error.message : String(error),
          errorCode: (error as any)?.code
        })
      })

      // Check notification preference based on recipient type
      const notificationType: EmailNotificationType =
        recipientType === "creator" ? "onCreatedTaskCompleted" : "onAssignedTaskCompleted"

      const shouldNotify = await shouldSendEmailNotification(userId, notificationType)
      if (!shouldNotify) {
        console.log(`[taskNotifications] User ${userId} has ${notificationType} disabled, skipping email`)
        continue
      }

      // Fetch user details
      const userDoc = await getDoc(doc(db, "users", userId))
      if (!userDoc.exists()) {
        console.warn(`[taskNotifications] User ${userId} not found, skipping`)
        continue
      }

      const userData = userDoc.data()
      const recipientEmail = userData?.email

      if (!recipientEmail) {
        console.warn(`[taskNotifications] User ${userId} has no email, skipping`)
        continue
      }

      // Send message to background script
      chrome.runtime.sendMessage({
        type: "SEND_TASK_COMPLETION_NOTIFICATION",
        payload: {
          recipientEmail,
          completerName,
          taskTitle,
          taskDescription,
          priority,
          recipientType,
        },
      })

      console.log(`[taskNotifications] Sent completion notification to ${recipientEmail} (${recipientType})`)

      // Rate limit: wait 500ms before next email (2 requests/second max)
      if (i < recipients.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } catch (error) {
      console.error(`[taskNotifications] Failed to send completion notification to user ${userId}:`, error)
      // Continue with next user
    }
  }
}

/**
 * Send task update notifications
 */
export async function sendTaskUpdateNotifications({
  updaterName,
  updaterUserId,
  assigneeUserIds,
  taskId,
  taskTitle,
  projectId,
  changes,
  workspaceId,
}: {
  updaterName: string
  updaterUserId: string
  assigneeUserIds: string[]
  taskId: string
  taskTitle: string
  projectId: string
  changes: ChangeDetail[]
  workspaceId: string
}): Promise<void> {
  if (changes.length === 0) {
    return
  }

  if (assigneeUserIds.length === 0) {
    return
  }

  for (let i = 0; i < assigneeUserIds.length; i++) {
    const userId = assigneeUserIds[i]
    try {
      // Skip if notifying themselves
      if (userId === updaterUserId) {
        continue
      }

      // Create in-app notification (independent of email preferences, non-blocking)
      console.log('[sendTaskUpdateNotifications] Attempting in-app notification', {
        userId,
        notificationType: "task_updated",
        taskId,
        taskTitle,
        projectId,
        workspaceId,
        changesCount: changes.length
      })

      logTaskNotification(
        userId,
        "task_updated",
        {
          taskId,
          taskTitle,
          projectId,
          workspaceId,
          actorId: updaterUserId,
          actorName: updaterName,
          changes,
        }
      ).catch((error) => {
        console.error("[sendTaskUpdateNotifications] In-app notification FAILED:", error, {
          userId,
          taskId,
          taskTitle,
          changesCount: changes.length,
          errorMessage: error instanceof Error ? error.message : String(error),
          errorCode: (error as any)?.code
        })
      })

      // Check notification preference
      const shouldNotify = await shouldSendEmailNotification(userId, "onAssignedTaskUpdated")
      if (!shouldNotify) {
        console.log(`[taskNotifications] User ${userId} has onAssignedTaskUpdated disabled, skipping email`)
        continue
      }

      // Fetch user details
      const userDoc = await getDoc(doc(db, "users", userId))
      if (!userDoc.exists()) {
        console.warn(`[taskNotifications] User ${userId} not found, skipping`)
        continue
      }

      const userData = userDoc.data()
      const recipientEmail = userData?.email

      if (!recipientEmail) {
        console.warn(`[taskNotifications] User ${userId} has no email, skipping`)
        continue
      }

      // Send message to background script
      chrome.runtime.sendMessage({
        type: "SEND_TASK_UPDATE_NOTIFICATION",
        payload: {
          recipientEmail,
          updaterName,
          taskTitle,
          changes,
        },
      })

      console.log(`[taskNotifications] Sent update notification to ${recipientEmail}`)

      // Rate limit: wait 500ms before next email (2 requests/second max)
      if (i < assigneeUserIds.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } catch (error) {
      console.error(`[taskNotifications] Failed to send update notification to user ${userId}:`, error)
      // Continue with next user
    }
  }
}

/**
 * Detect which users were newly mentioned in a description
 * Returns user IDs of newly mentioned users (not previously mentioned)
 */
export function detectNewDescriptionMentions(
  oldMentions: Array<{ userId: string; displayName: string }> | undefined,
  newMentions: Array<{ userId: string; displayName: string }> | undefined
): string[] {
  if (!newMentions || newMentions.length === 0) {
    return []
  }

  const oldUserIds = new Set((oldMentions || []).map(m => m.userId))
  return newMentions
    .filter(m => !oldUserIds.has(m.userId))
    .map(m => m.userId)
}

/**
 * Send description mention notifications
 * Notifies users who were @mentioned in a task description
 */
export async function sendDescriptionMentionNotifications({
  mentionerName,
  mentionerUserId,
  mentionedUserIds,
  taskId,
  taskTitle,
  projectId,
  workspaceId,
}: {
  mentionerName: string
  mentionerUserId: string
  mentionedUserIds: string[]
  taskId: string
  taskTitle: string
  projectId: string
  workspaceId: string
}): Promise<void> {
  if (mentionedUserIds.length === 0) {
    return
  }

  for (let i = 0; i < mentionedUserIds.length; i++) {
    const userId = mentionedUserIds[i]
    try {
      // Skip if mentioning themselves
      if (userId === mentionerUserId) {
        continue
      }

      // Create in-app notification (independent of email preferences, non-blocking)
      console.log('[sendDescriptionMentionNotifications] Attempting in-app notification', {
        userId,
        notificationType: "task_description_mentioned",
        taskId,
        taskTitle,
        projectId,
        workspaceId
      })

      logTaskNotification(
        userId,
        "task_description_mentioned",
        {
          taskId,
          taskTitle,
          projectId,
          workspaceId,
          actorId: mentionerUserId,
          actorName: mentionerName,
        }
      ).catch((error) => {
        console.error("[sendDescriptionMentionNotifications] In-app notification FAILED:", error, {
          userId,
          taskId,
          taskTitle,
          errorMessage: error instanceof Error ? error.message : String(error),
          errorCode: (error as any)?.code
        })
      })

      // Auto-follow mentioned users to the task (non-blocking)
      try {
        const { autoFollowTask } = await import("./taskFollowers")
        autoFollowTask(taskId, projectId, workspaceId, userId).catch(err =>
          console.error("[sendDescriptionMentionNotifications] Auto-follow failed:", err)
        )
      } catch (error) {
        console.error("[sendDescriptionMentionNotifications] Import taskFollowers failed:", error)
      }

      // Check notification preference
      const shouldNotify = await shouldSendEmailNotification(userId, "onMentionInDescription")
      if (!shouldNotify) {
        console.log(`[taskNotifications] User ${userId} has onMentionInDescription disabled, skipping email`)
        continue
      }

      // Fetch user details
      const userDoc = await getDoc(doc(db, "users", userId))
      if (!userDoc.exists()) {
        console.warn(`[taskNotifications] User ${userId} not found, skipping`)
        continue
      }

      const userData = userDoc.data()
      const recipientEmail = userData?.email

      if (!recipientEmail) {
        console.warn(`[taskNotifications] User ${userId} has no email, skipping`)
        continue
      }

      // Send message to background script
      chrome.runtime.sendMessage({
        type: "SEND_DESCRIPTION_MENTION_NOTIFICATION",
        payload: {
          recipientEmail,
          mentionerName,
          taskTitle,
        },
      })

      console.log(`[taskNotifications] Sent description mention notification to ${recipientEmail}`)

      // Rate limit: wait 500ms before next email (2 requests/second max)
      if (i < mentionedUserIds.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } catch (error) {
      console.error(`[taskNotifications] Failed to send description mention notification to user ${userId}:`, error)
      // Continue with next user
    }
  }
}
