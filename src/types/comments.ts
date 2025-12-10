import { Timestamp } from "firebase/firestore"

export type MentionData = {
  userId: string
  displayName: string
}

export type FileAttachment = {
  url: string
  name: string
  size: number
  type: string  // MIME type
}

export type CommentDoc = {
  id: string
  taskId: string
  projectId: string
  workspaceId: string
  content: string
  mentions: MentionData[] // Array of mentioned users with IDs and display names
  imageUrls?: string[] // Optional attached image URLs (Firebase Storage)
  fileAttachments?: FileAttachment[] // Optional attached files (non-image)
  createdBy: string // User ID of comment creator
  createdByName: string // Display name of creator (fetched from Firestore users collection)
  createdByPhoto?: string // Photo URL of creator (fetched from Firestore users collection)
  createdAt: Timestamp
  updatedAt: Timestamp | null
  isEdited: boolean
}

export type MentionSuggestion = {
  userId: string
  displayName: string
  email: string
  photoURL?: string
}

export type ParsedMention = {
  userId: string
  displayName: string
  startIndex: number
  endIndex: number
}

// Pending comment for task creation mode (before task exists)
export type PendingComment = {
  id: string           // Local temp ID for UI keying
  content: string      // The comment text with @displayName format
  mentions: MentionData[]  // Array of mentioned users
  imageUrls?: string[] // Optional attached image URLs
  fileAttachments?: FileAttachment[] // Optional attached files
}