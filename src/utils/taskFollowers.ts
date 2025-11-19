import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore"
import { db } from "./firebase"
import type { TaskDoc } from "./db"

/**
 * Auto-follow a task - adds user to followers array if not already present
 * Non-blocking: errors are logged but don't throw
 */
export async function autoFollowTask(
  taskId: string,
  projectId: string,
  workspaceId: string,
  userId: string
): Promise<void> {
  try {
    const taskRef = doc(
      db,
      `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`
    )

    // Use arrayUnion to prevent duplicates automatically
    await updateDoc(taskRef, {
      followers: arrayUnion(userId)
    })

    console.log(`[taskFollowers] User ${userId} auto-followed task ${taskId}`)
  } catch (error) {
    console.error(`[taskFollowers] Failed to auto-follow task ${taskId}:`, error)
    // Non-blocking: don't throw, just log
  }
}

/**
 * Auto-unfollow a task - removes user from followers array
 * Non-blocking: errors are logged but don't throw
 */
export async function autoUnfollowTask(
  taskId: string,
  projectId: string,
  workspaceId: string,
  userId: string
): Promise<void> {
  try {
    const taskRef = doc(
      db,
      `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`
    )

    await updateDoc(taskRef, {
      followers: arrayRemove(userId)
    })

    console.log(`[taskFollowers] User ${userId} auto-unfollowed task ${taskId}`)
  } catch (error) {
    console.error(`[taskFollowers] Failed to auto-unfollow task ${taskId}:`, error)
    // Non-blocking: don't throw, just log
  }
}

/**
 * Get all users who should receive notifications for this task
 * Returns unique list of: creator + assignees + followers
 */
export function getTaskFollowers(task: TaskDoc): string[] {
  const followers = new Set<string>()

  // Add creator
  if (task.createdBy) {
    followers.add(task.createdBy)
  }

  // Add all assignees
  if (task.assignees && Array.isArray(task.assignees)) {
    task.assignees.forEach(userId => {
      if (userId) followers.add(userId)
    })
  }

  // Add explicit followers
  if (task.followers && Array.isArray(task.followers)) {
    task.followers.forEach(userId => {
      if (userId) followers.add(userId)
    })
  }

  return Array.from(followers)
}

/**
 * Check if a user should receive a comment notification for this task
 */
export function shouldUserReceiveCommentNotification(
  task: TaskDoc,
  userId: string,
  isCommentAuthor: boolean
): boolean {
  // Never notify comment author
  if (isCommentAuthor) {
    return false
  }

  // Check if user is in followers list
  const followers = getTaskFollowers(task)
  return followers.includes(userId)
}
