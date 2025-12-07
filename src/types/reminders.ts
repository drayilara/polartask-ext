import { Timestamp } from "firebase/firestore"

/**
 * Reminder status lifecycle:
 * - "pending": Waiting to fire at `fireAt` time
 * - "sent": Notification sent, kept for 7-day audit trail
 * - "cancelled": Task was completed/archived before reminder fired (then deleted)
 */
export type ReminderStatus = "pending" | "sent" | "cancelled"

/**
 * Reminder document stored in top-level `reminders` collection.
 * Top-level collection enables efficient cron queries without collectionGroup.
 */
export interface Reminder {
  id: string

  // Ownership
  userId: string              // User who will receive reminder
  workspaceId: string
  taskId: string
  projectId: string

  // Denormalized for display (avoid extra reads)
  taskTitle: string
  projectName: string

  // Timing - Store UTC timestamp for when to fire
  fireAt: Timestamp           // UTC timestamp (converted from user's local time)

  // State
  status: ReminderStatus
  sentAt?: Timestamp          // When notification was sent (for 7-day cleanup)

  // Metadata
  createdAt: Timestamp
  createdBy: string           // Could be different from userId
}

/**
 * Data needed to create a reminder (without auto-generated fields)
 */
export interface CreateReminderData {
  userId: string
  workspaceId: string
  taskId: string
  projectId: string
  taskTitle: string
  projectName: string
  fireAt: Date                // Will be converted to Timestamp
  createdBy: string
}

/**
 * Preset reminder options with default time of 8:00 AM local
 */
export type ReminderPreset = "tomorrow" | "in_2_days" | "next_week"

/**
 * Maximum reminders per user per task (prevent spam)
 */
export const MAX_REMINDERS_PER_TASK = 5

/**
 * Default reminder time for presets (8:00 AM)
 */
export const DEFAULT_REMINDER_HOUR = 8
export const DEFAULT_REMINDER_MINUTE = 0
