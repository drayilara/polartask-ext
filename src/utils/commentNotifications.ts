import { doc, getDoc } from "firebase/firestore"
import { db } from "./firebase"
import type { CommentDoc, MentionData } from "~/types/comments"
import type { TaskDoc } from "./db"
import { createComment } from "./db"
import { getTaskFollowers, autoFollowTask } from "./taskFollowers"
import { logTaskNotification, logTaskNotifications } from "./inAppNotifications"
import { shouldSendEmailNotification } from "./taskNotifications"
import { createCommentNotificationWithAggregation } from "./notificationAggregation"

const GRACE_PERIOD_MS = 2 * 60 * 1000 // 2 minutes

/**
 * Main entry point for comment notifications
 * Handles added, edited, and deleted comment events
 */
export async function sendCommentNotifications(
  commentDoc: CommentDoc,
  taskDoc: TaskDoc,
  action: "added" | "edited" | "deleted"
): Promise<void> {
  try {
    console.log(`[commentNotifications] Processing ${action} action`, {
      commentId: commentDoc.id,
      taskId: commentDoc.taskId,
      author: commentDoc.createdBy
    })

    switch (action) {
      case "added":
        await handleCommentAdded(commentDoc, taskDoc)
        break
      case "edited":
        await handleCommentEdited(commentDoc, taskDoc)
        break
      case "deleted":
        await handleCommentDeleted(commentDoc, taskDoc)
        break
    }
  } catch (error) {
    console.error("[commentNotifications] Failed to send notifications:", error)
    // Don't throw - notifications should never block core functionality
  }
}

/**
 * Handle notifications for new comments
 */
async function handleCommentAdded(comment: CommentDoc, task: TaskDoc): Promise<void> {
  // Get all followers
  const followers = getTaskFollowers(task)

  // Extract mentioned user IDs
  const mentionedUserIds = comment.mentions?.map(m => m.userId) || []

  // Auto-follow mentioned users first
  if (mentionedUserIds.length > 0) {
    await Promise.allSettled(
      mentionedUserIds.map(userId =>
        autoFollowTask(task.id, task.projectId, task.workspaceId, userId)
      )
    )
  }

  // Deduplicate recipients
  const { mentionedRecipients, regularRecipients } = deduplicateRecipients(
    followers,
    mentionedUserIds,
    comment.createdBy
  )

  const commentPreview = comment.content.slice(0, 100)

  // Send mention notifications (higher priority)
  if (mentionedRecipients.length > 0) {
    console.log(`[commentNotifications] Sending ${mentionedRecipients.length} mention notifications`)

    await Promise.allSettled(
      mentionedRecipients.map(async (userId) => {
        // In-app notification (no aggregation for mentions)
        await logTaskNotification(userId, "task_comment_mentioned", {
          taskId: task.id,
          taskTitle: task.title,
          projectId: task.projectId,
          workspaceId: task.workspaceId,
          actorId: comment.createdBy,
          actorName: comment.createdByName || "Someone",
          metadata: {
            commentId: comment.id,
            commentPreview,
            commentAuthorId: comment.createdBy,
            commentAuthorName: comment.createdByName
          }
        })

        // Email notification
        await sendCommentEmail(userId, comment, task, "mention")
      })
    )
  }

  // Send regular comment notifications ONLY if there are NO @mentions
  // When someone is specifically mentioned, only they should be notified - not all followers
  if (regularRecipients.length > 0 && mentionedUserIds.length === 0) {
    console.log(`[commentNotifications] Sending ${regularRecipients.length} comment notifications (no mentions)`)

    await Promise.allSettled(
      regularRecipients.map(async (userId) => {
        // In-app notification WITH aggregation
        await createCommentNotificationWithAggregation(
          userId,
          task.id,
          task.workspaceId,
          "task_comment_added",
          {
            taskId: task.id,
            taskTitle: task.title,
            projectId: task.projectId,
            workspaceId: task.workspaceId,
            actorId: comment.createdBy,
            actorName: comment.createdByName || "Someone",
            metadata: {
              commentId: comment.id,
              commentPreview,
              commentAuthorId: comment.createdBy,
              commentAuthorName: comment.createdByName
            }
          }
        )

        // Email notification (no aggregation)
        await sendCommentEmail(userId, comment, task, "comment")
      })
    )
  }
}

/**
 * Handle notifications for edited comments (with grace period)
 */
async function handleCommentEdited(comment: CommentDoc, task: TaskDoc): Promise<void> {
  // Check grace period
  const createdAt = comment.createdAt?.toMillis?.() || 0
  const now = Date.now()
  const timeSinceCreation = now - createdAt

  if (timeSinceCreation < GRACE_PERIOD_MS) {
    console.log("[commentNotifications] Edit within grace period, skipping notifications")
    return
  }

  // Get followers (exclude comment author)
  const followers = getTaskFollowers(task).filter(uid => uid !== comment.createdBy)

  if (followers.length === 0) return

  const commentPreview = comment.content.slice(0, 100)

  // Send edit notifications
  await logTaskNotifications(followers, "task_comment_edited", {
    taskId: task.id,
    taskTitle: task.title,
    projectId: task.projectId,
    workspaceId: task.workspaceId,
    actorId: comment.createdBy,
    actorName: comment.createdByName || "Someone",
    metadata: {
      commentId: comment.id,
      commentPreview,
      commentAuthorId: comment.createdBy,
      commentAuthorName: comment.createdByName
    }
  })

  // Send emails (use onCommentAdded preference for edits)
  await Promise.allSettled(
    followers.map(userId => sendCommentEmail(userId, comment, task, "comment"))
  )
}

/**
 * Handle notifications for deleted comments (with grace period)
 */
async function handleCommentDeleted(comment: CommentDoc, task: TaskDoc): Promise<void> {
  // Check grace period
  const createdAt = comment.createdAt?.toMillis?.() || 0
  const now = Date.now()
  const timeSinceCreation = now - createdAt

  if (timeSinceCreation < GRACE_PERIOD_MS) {
    console.log("[commentNotifications] Delete within grace period, skipping notifications")
    return
  }

  // Get followers (exclude comment author)
  const followers = getTaskFollowers(task).filter(uid => uid !== comment.createdBy)

  if (followers.length === 0) return

  const commentPreview = comment.content.slice(0, 100)

  // Send delete notifications
  await logTaskNotifications(followers, "task_comment_deleted", {
    taskId: task.id,
    taskTitle: task.title,
    projectId: task.projectId,
    workspaceId: task.workspaceId,
    actorId: comment.createdBy,
    actorName: comment.createdByName || "Someone",
    metadata: {
      commentId: comment.id,
      commentPreview,  // Preserve preview so users know what was deleted
      commentAuthorId: comment.createdBy,
      commentAuthorName: comment.createdByName
    }
  })

  // No emails for deletes (to avoid spam)
}

/**
 * Deduplicate notification recipients
 * Mentioned users get priority (only mention notification)
 * Regular followers get comment notification (if not mentioned)
 */
function deduplicateRecipients(
  followers: string[],
  mentioned: string[],
  author: string
): { mentionedRecipients: string[], regularRecipients: string[] } {
  // Filter out self-mentions from mentioned list
  const mentionedSet = new Set(mentioned.filter(uid => uid !== author))
  const followerSet = new Set(followers.filter(uid => uid !== author))

  // Remove mentioned users from regular followers (they get mention notification only)
  const regularRecipients = Array.from(followerSet).filter(uid => !mentionedSet.has(uid))

  return {
    mentionedRecipients: Array.from(mentionedSet),
    regularRecipients
  }
}

/**
 * Send email notification for comment or mention
 */
async function sendCommentEmail(
  recipientUserId: string,
  commentDoc: CommentDoc,
  taskDoc: TaskDoc,
  notificationType: "comment" | "mention"
): Promise<void> {
  try {
    // Check email preference
    const emailPref = notificationType === "mention"
      ? "onMentionInComment"
      : "onCommentAdded"

    const shouldSend = await shouldSendEmailNotification(recipientUserId, emailPref)
    if (!shouldSend) {
      return
    }

    // Fetch recipient email
    const recipientDoc = await getDoc(doc(db, "users", recipientUserId))
    if (!recipientDoc.exists() || !recipientDoc.data().email) {
      console.log(`[commentNotifications] User ${recipientUserId} has no email`)
      return
    }

    const recipientEmail = recipientDoc.data().email

    // Fetch commenter details from Firestore (source of truth)
    const commenterDoc = await getDoc(doc(db, "users", commentDoc.createdBy))
    const commenterData = commenterDoc.exists() ? commenterDoc.data() : null
    const commenterName = commenterData?.displayName || commenterData?.email || "Someone"
    const commenterPhoto = commenterData?.customPhotoURL || commenterData?.photoURL || null

    const commentPreview = commentDoc.content.slice(0, 100)

    // Send to background script
    const messageType = notificationType === "mention"
      ? "SEND_MENTION_NOTIFICATION"
      : "SEND_COMMENT_NOTIFICATION"

    console.log(`[commentNotifications] Sending ${notificationType} email to ${recipientEmail}`)

    await chrome.runtime.sendMessage({
      type: messageType,
      payload: {
        recipientEmail,
        commenterName,
        commenterPhoto, // Include photo for email template
        taskTitle: taskDoc.title,
        commentPreview,
        taskDescription: taskDoc.description || null,
        priority: taskDoc.priority || null
      }
    })
  } catch (error) {
    console.error(`[commentNotifications] Failed to send ${notificationType} email:`, error)
    // Don't throw - email failures shouldn't break notifications
  }
}

/**
 * Creates a comment and sends notifications in one call.
 * Use this when creating comments outside of the useComments hook
 * (e.g., pending comments saved during task creation).
 */
export async function createCommentWithNotifications(
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentData: {
    content: string
    mentions: MentionData[]
    createdBy: string
    createdByName: string
    createdByPhoto: string
  }
): Promise<string | null> {
  try {
    // Create the comment in Firestore
    const commentId = await createComment(db, workspaceId, projectId, taskId, commentData)

    if (!commentId) {
      console.error("[createCommentWithNotifications] Failed to create comment")
      return null
    }

    // Auto-follow the commenter
    await autoFollowTask(taskId, projectId, workspaceId, commentData.createdBy).catch(err =>
      console.error("[createCommentWithNotifications] Auto-follow failed:", err)
    )

    // Fetch task document for notifications
    const taskRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`)
    const taskSnap = await getDoc(taskRef)

    if (!taskSnap.exists()) {
      console.warn("[createCommentWithNotifications] Task not found, skipping notifications")
      return commentId
    }

    const taskData = { id: taskSnap.id, ...taskSnap.data() } as TaskDoc

    // Fetch the comment document
    const commentRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`)
    const commentSnap = await getDoc(commentRef)

    if (!commentSnap.exists()) {
      console.warn("[createCommentWithNotifications] Comment not found, skipping notifications")
      return commentId
    }

    const commentDoc = { id: commentSnap.id, ...commentSnap.data() } as CommentDoc

    // Send notifications (non-blocking)
    sendCommentNotifications(commentDoc, taskData, "added").catch(err =>
      console.error("[createCommentWithNotifications] Failed to send notifications:", err)
    )

    return commentId
  } catch (error) {
    console.error("[createCommentWithNotifications] Error:", error)
    throw error
  }
}
