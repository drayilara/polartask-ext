import { Timestamp } from "firebase/firestore"

export type MentionData = {
  userId: string
  displayName: string
}

export type CommentDoc = {
  id: string
  taskId: string
  projectId: string
  workspaceId: string
  content: string
  mentions: MentionData[] // Array of mentioned users with IDs and display names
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