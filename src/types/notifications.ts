import type { Timestamp } from "firebase/firestore"

// In-app notification types
export type InAppNotificationType =
  | "task_assigned"         // User was assigned to a task
  | "task_removed"          // User was removed from a task
  | "task_completed"        // A task was completed (creator or assignee notified)
  | "task_updated"          // A task was updated (assignees notified)
  | "task_due_soon"         // Task is due tomorrow
  | "task_due_today"        // Task is due today
  | "task_overdue"          // Task is past due date
  | "task_reminder"         // Custom reminder set by user
  | "invite_failure"        // Invite failed (existing type, for compatibility)
  | "task_comment_added"    // New comment added to a followed task
  | "task_comment_mentioned" // User was @mentioned in a comment
  | "task_comment_edited"   // Comment was edited (after grace period)
  | "task_comment_deleted"  // Comment was deleted (after grace period)
  | "task_description_mentioned" // User was @mentioned in task description

// Change detail for task updates
export type ChangeDetail = {
  field: string
  oldValue: string
  newValue: string
  type: "changed" | "added" | "removed"
}

// Notification document stored in Firestore
export type NotificationDoc = {
  id: string
  type: InAppNotificationType
  taskId?: string           // Task that triggered notification
  taskTitle?: string        // Task title for display
  projectId?: string        // Project context
  projectName?: string      // Project name for display (used by task_reminder)
  workspaceId: string       // Workspace context
  actorId?: string          // User who triggered the action
  actorName?: string        // Actor display name
  changes?: ChangeDetail[]  // For task_updated type
  read: boolean             // Read/unread status
  createdAt: Timestamp      // When notification was created
  eventId: string           // Deterministic ID for idempotency
  metadata?: Record<string, any>  // Additional context
}

// Grouped notifications by date
export type NotificationGroup = {
  label: string             // "Today", "Yesterday", "This Week", "Older"
  notifications: NotificationDoc[]
}

// Notification preferences (matches user document schema)
export type InAppNotificationPreferences = {
  enabled: boolean
  onAssignedToTask: boolean
  onRemovedFromTask: boolean
  onCreatedTaskCompleted: boolean
  onAssignedTaskCompleted: boolean
  onTaskDueSoon: boolean
  onTaskOverdue: boolean
  onAssignedTaskUpdated: boolean
}
