// src/utils/db.ts
import type { User } from "firebase/auth/web-extension"
import {
  arrayUnion,
  arrayRemove,
  collection,
  collectionGroup,
  doc,
  addDoc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  runTransaction,
  orderBy,
  startAfter,
  limit as limitQuery,
  updateDoc,
  deleteDoc,
  increment,
  type Firestore
} from "firebase/firestore"
import { db } from "./firebase"
import { CommentDoc, MentionData, FileAttachment } from "~/types/comments"
import type { Reminder, CreateReminderData } from "~/types/reminders"
import { deleteImageFromStorage } from "./imageCleanup"
// DeltaObject import removed - now using HTML strings for rich text

// -----------------
// Projects
// -----------------
export type ColumnConfig = {
  not_started: string
  in_progress: string
  done: string
}

const DEFAULT_COLUMN_NAMES: ColumnConfig = {
  not_started: "Not Started",
  in_progress: "In Progress",
  done: "Done"
}

// New flexible status system
export type StatusDefinition = {
  id: string
  label: string
  order: number
  isCompletionState: boolean
  color?: string
}

export const DEFAULT_STATUSES: StatusDefinition[] = [
  { id: "not_started", label: "Not Started", order: 0, isCompletionState: false },
  { id: "in_progress", label: "In Progress", order: 1, isCompletionState: false },
  { id: "done", label: "Done", order: 2, isCompletionState: true }
]

export type ProjectDoc = {
  id: string
  name: string
  workspaceId: string
  createdBy: string
  order: number
  isDefault: boolean
  createdAt: any
  updatedAt: any
  columnNames?: ColumnConfig  // Deprecated: kept for backward compatibility
  statuses?: StatusDefinition[]  // New: flexible status system
}

// -----------------
// Tasks
// -----------------
export type TaskStatus = string // Changed from union type to support dynamic statuses
export type TaskPriority = "standard" | "priority" | "urgent"

export type SubtaskDoc = {
  id: string
  title: string
  completed: boolean
  order: number
}

export type LinkDoc = {
  id: string
  title: string
  url: string
  createdAt: any
}

export type MailAttachmentDoc = {
  id: string
  messageId: string
  threadId: string
  subject: string
  sender: string
  receivedAt: any
  gmailUrl: string
}

export type TaskDoc = {
  id: string
  projectId: string
  workspaceId: string
  title: string
  description: string
  descriptionHtml?: string  // Rich text description in HTML format (from Tiptap)
  descriptionMentions?: { userId: string; displayName: string }[]  // Users mentioned in description
  status: TaskStatus
  priority: TaskPriority
  color: string | null
  order: number
  startDate: any
  startTime: string | null
  endDate: any
  endTime: string | null
  assignees: string[]
  followers: string[]       // Users following this task for notifications
  tags: string[]
  subtasks: SubtaskDoc[]
  links: LinkDoc[]
  mailAttachments: MailAttachmentDoc[]
  assets?: FileAttachment[]  // Task-level file/image attachments
  createdBy: string
  createdAt: any
  updatedAt: any
  completedAt: any
  isArchived: boolean
  capturedBy?: string        // User ID who captured task from email
  capturedAt?: any           // Timestamp when task was captured
  captureContext?: string    // User's additional notes during capture
  attachmentCount?: number   // Total count of file attachments in comments (images + files)
  commentCount?: number      // Total count of comments on this task
}

// -----------------
// Workspaces
// -----------------
export async function createWorkspace(
  db: Firestore,
  userId: string,
  name: string
): Promise<string> {
  const wsRef = doc(collection(db, "workspaces"))
  const workspaceId = wsRef.id

  const projectRef = doc(collection(db, `workspaces/${workspaceId}/projects`))
  const projectId = projectRef.id

  const batch = writeBatch(db)

  // Create workspace with billing fields
  const trialEndsAt = new Date()
  trialEndsAt.setDate(trialEndsAt.getDate() + 7) // 7 days from now

  batch.set(wsRef, {
    id: workspaceId,
    name,
    ownerUid: userId,
    plan: "trial",
    trialEndsAt: trialEndsAt.toISOString(),
    stripe: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  })

  // Create default project
  batch.set(projectRef, {
    id: projectId,
    name: "My First Project",
    workspaceId,
    createdBy: userId,
    order: 0,
    isDefault: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  })

  // Auto-detect timezone for member
  const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  // Create member in workspace subcollection (NO timezone - stored in flat membership only)
  batch.set(doc(db, `workspaces/${workspaceId}/members/${userId}`), {
    userId,
    role: "owner",
    joinedAt: serverTimestamp()
  })

  // Create flat membership record (timezone ONLY stored here - single source of truth)
  batch.set(doc(db, "memberships", `${workspaceId}_${userId}`), {
    workspaceId,
    userId,
    role: "owner",
    timezone: detectedTimezone,
    joinedAt: serverTimestamp()
  })

  // Add workspace to user's workspaceIds array
  batch.set(
    doc(db, "users", userId),
    {
      workspaceIds: arrayUnion(workspaceId),
      activeWorkspaceId: workspaceId,
      activeProjectId: projectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  await batch.commit()
  return workspaceId
}

export async function updateWorkspace(
  db: Firestore,
  workspaceId: string,
  updates: { name?: string }
): Promise<void> {
  await setDoc(
    doc(db, `workspaces/${workspaceId}`),
    {
      ...updates,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

// Maximum batch size (Firestore limit is 500, use 400 for safety)
const BATCH_SIZE = 400

/**
 * Helper to delete documents in chunks to avoid exceeding Firestore's 500 operation limit
 */
async function deleteDocumentsInChunks(
  db: Firestore,
  docs: any[],
  chunkSize: number = BATCH_SIZE
): Promise<void> {
  for (let i = 0; i < docs.length; i += chunkSize) {
    const chunk = docs.slice(i, i + chunkSize)
    const batch = writeBatch(db)
    chunk.forEach((docSnap) => batch.delete(docSnap.ref))
    await batch.commit()
  }
}

export async function deleteWorkspace(
  db: Firestore,
  workspaceId: string,
  requestingUserId: string
): Promise<void> {
  // PERMISSION CHECK: Verify user is owner or admin
  const workspaceRef = doc(db, `workspaces/${workspaceId}`)
  const workspaceSnap = await getDoc(workspaceRef)

  if (!workspaceSnap.exists()) {
    throw new Error(`Workspace ${workspaceId} not found`)
  }

  const workspaceData = workspaceSnap.data() as any
  const isOwner = workspaceData.ownerUid === requestingUserId

  if (!isOwner) {
    // Check if user is admin
    const memberRef = doc(db, `workspaces/${workspaceId}/members/${requestingUserId}`)
    const memberSnap = await getDoc(memberRef)

    if (!memberSnap.exists() || memberSnap.data().role !== "admin") {
      throw new Error("Permission denied: Only workspace owners or admins can delete workspaces")
    }
  }

  // PHASE 1: Gather all data to delete
  console.log(`[deleteWorkspace] Starting deletion of workspace ${workspaceId}`)

  // Get all projects in workspace
  const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
  const projectsSnapshot = await getDocs(projectsRef)
  console.log(`[deleteWorkspace] Found ${projectsSnapshot.size} projects`)

  // Get all tasks across all projects
  const allTasksToDelete: any[] = []
  for (const projectDoc of projectsSnapshot.docs) {
    const projectId = projectDoc.id
    const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
    const tasksSnapshot = await getDocs(tasksRef)
    allTasksToDelete.push(...tasksSnapshot.docs)
  }
  console.log(`[deleteWorkspace] Found ${allTasksToDelete.length} tasks`)

  // Get all members
  const membersRef = collection(db, `workspaces/${workspaceId}/members`)
  const membersSnapshot = await getDocs(membersRef)
  console.log(`[deleteWorkspace] Found ${membersSnapshot.size} members`)

  // Get all flat memberships
  const membershipsQuery = query(
    collection(db, "memberships"),
    where("workspaceId", "==", workspaceId)
  )
  const membershipsSnapshot = await getDocs(membershipsQuery)
  console.log(`[deleteWorkspace] Found ${membershipsSnapshot.size} flat memberships`)

  // Get all pending invites
  const invitesQuery = query(
    collection(db, "invites"),
    where("workspaceId", "==", workspaceId)
  )
  const invitesSnapshot = await getDocs(invitesQuery)
  console.log(`[deleteWorkspace] Found ${invitesSnapshot.size} invites`)

  // For each member, determine their next workspace and current state
  const userUpdates: Array<{
    userId: string
    currentActiveWorkspaceId: string | null
    nextWorkspaceId: string | null
  }> = []

  for (const memberDoc of membersSnapshot.docs) {
    const userId = memberDoc.data().userId
    const userRef = doc(db, "users", userId)
    const userSnap = await getDoc(userRef)

    if (userSnap.exists()) {
      const userData = userSnap.data() as any
      const currentActiveWorkspaceId = userData.activeWorkspaceId || null
      const workspaceIds = (userData.workspaceIds || []).filter((id: string) => id !== workspaceId)

      // If this was their active workspace, find next available workspace
      let nextWorkspaceId: string | null = null
      if (currentActiveWorkspaceId === workspaceId && workspaceIds.length > 0) {
        nextWorkspaceId = workspaceIds[0] // Use first available workspace
      }

      userUpdates.push({ userId, currentActiveWorkspaceId, nextWorkspaceId })
    }
  }

  // PHASE 2: Delete tasks in batches (largest collection, most likely to exceed limit)
  if (allTasksToDelete.length > 0) {
    console.log(`[deleteWorkspace] Deleting ${allTasksToDelete.length} tasks in batches...`)
    await deleteDocumentsInChunks(db, allTasksToDelete)
    console.log(`[deleteWorkspace] Tasks deleted`)
  }

  // PHASE 3: Delete projects in batches
  if (projectsSnapshot.docs.length > 0) {
    console.log(`[deleteWorkspace] Deleting ${projectsSnapshot.docs.length} projects in batches...`)
    await deleteDocumentsInChunks(db, projectsSnapshot.docs)
    console.log(`[deleteWorkspace] Projects deleted`)
  }

  // PHASE 4: Delete members and memberships in batches
  if (membersSnapshot.docs.length > 0) {
    console.log(`[deleteWorkspace] Deleting ${membersSnapshot.docs.length} members...`)
    await deleteDocumentsInChunks(db, membersSnapshot.docs)
    console.log(`[deleteWorkspace] Members deleted`)
  }

  if (membershipsSnapshot.docs.length > 0) {
    console.log(`[deleteWorkspace] Deleting ${membershipsSnapshot.docs.length} flat memberships...`)
    await deleteDocumentsInChunks(db, membershipsSnapshot.docs)
    console.log(`[deleteWorkspace] Flat memberships deleted`)
  }

  // PHASE 5: Delete invites in batches
  if (invitesSnapshot.docs.length > 0) {
    console.log(`[deleteWorkspace] Deleting ${invitesSnapshot.docs.length} invites...`)
    await deleteDocumentsInChunks(db, invitesSnapshot.docs)
    console.log(`[deleteWorkspace] Invites deleted`)
  }

  // PHASE 6: Final transaction - update users and delete workspace
  // This is safe to do in a transaction since userUpdates is usually small (< 100)
  const USERS_PER_BATCH = 100
  for (let i = 0; i < userUpdates.length; i += USERS_PER_BATCH) {
    const userChunk = userUpdates.slice(i, i + USERS_PER_BATCH)
    const batch = writeBatch(db)

    for (const { userId, currentActiveWorkspaceId, nextWorkspaceId } of userChunk) {
      const userRef = doc(db, "users", userId)
      const updates: any = {
        workspaceIds: arrayRemove(workspaceId),
        updatedAt: serverTimestamp()
      }

      // If this was their active workspace, update to next available
      if (currentActiveWorkspaceId === workspaceId) {
        updates.activeWorkspaceId = nextWorkspaceId
        updates.activeProjectId = null // Clear project since it's in deleted workspace
      }

      batch.update(userRef, updates)
    }

    await batch.commit()
    console.log(`[deleteWorkspace] Updated ${userChunk.length} users`)
  }

  // PHASE 7: Delete the workspace document itself
  await deleteDoc(workspaceRef)
  console.log(`[deleteWorkspace] Workspace ${workspaceId} deleted successfully`)

  // Clean up reminders for all deleted tasks (non-blocking)
  if (allTasksToDelete.length > 0) {
    allTasksToDelete.forEach((taskDoc) => {
      deleteTaskReminders(db, taskDoc.id).catch((err) => {
        console.error("[deleteWorkspace] Failed to delete task reminders:", err)
      })
    })
  }
}

export async function ensurePrimaryWorkspace(db: Firestore, user: User): Promise<string> {
  const userRef = doc(db, "users", user.uid)

  // All reads now happen inside the transaction to prevent race conditions
  const result = await runTransaction(db, async (transaction) => {
    const userSnap = await transaction.get(userRef)
    const u = userSnap.exists() ? (userSnap.data() as any) : {}

    // Check for board-only access inside transaction
    const boardOnlyAccess = u?.boardOnlyAccess as { workspaceId: string; projectId: string }[] | undefined
    const workspaceIds = u?.workspaceIds as string[] | undefined

    if (boardOnlyAccess && boardOnlyAccess.length > 0 && (!workspaceIds || workspaceIds.length === 0)) {
      // Board-only user - set up their view without creating a workspace
      // Note: setupBoardOnlyUser must be called outside transaction since it's not transactional
      console.log("[ensurePrimaryWorkspace] User has board-only access, skipping workspace creation")
      // Return early - setupBoardOnlyUser will be called after transaction
      return `__BOARD_ONLY__:${boardOnlyAccess[0].workspaceId}`
    }

    // If workspace already exists, return it immediately
    if (u?.defaultWorkspaceId && u?.activeWorkspaceId) {
      return u.defaultWorkspaceId as string
    }

    // Generate IDs for workspace and project
    const wsRef = doc(collection(db, "workspaces"))
    const workspaceId = wsRef.id

    const projectRef = doc(collection(db, `workspaces/${workspaceId}/projects`))
    const projectId = projectRef.id

    // Calculate trial end date (7 days from now)
    const trialEndsAt = new Date()
    trialEndsAt.setDate(trialEndsAt.getDate() + 7)

    // Create workspace with billing fields
    transaction.set(wsRef, {
      id: workspaceId,
      name: "Untitled Workspace",
      ownerUid: user.uid,
      plan: "trial",
      trialEndsAt: trialEndsAt.toISOString(),
      stripe: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    })

    // Create default project
    transaction.set(projectRef, {
      id: projectId,
      name: "My First Project",
      workspaceId,
      createdBy: user.uid,
      order: 0,
      isDefault: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    })

    // Auto-detect timezone
    const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone

    // Create member in workspace subcollection (NO timezone - stored in flat membership only)
    transaction.set(doc(db, `workspaces/${workspaceId}/members/${user.uid}`), {
      userId: user.uid,
      role: "owner",
      joinedAt: serverTimestamp()
    })

    // Create flat membership record (timezone ONLY stored here - single source of truth)
    transaction.set(doc(db, "memberships", `${workspaceId}_${user.uid}`), {
      workspaceId,
      userId: user.uid,
      role: "owner",
      timezone: detectedTimezone,
      joinedAt: serverTimestamp()
    })

    // Update user doc with workspace and project references
    // Note: uid, email, displayName, photoURL, notifications, createdAt are set by Cloud Function
    // We only add workspace-related fields here using merge
    transaction.set(
      userRef,
      {
        defaultWorkspaceId: workspaceId,
        activeWorkspaceId: workspaceId,
        activeProjectId: projectId,
        workspaceIds: arrayUnion(workspaceId),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    )

    return workspaceId
  })

  // Handle board-only users after transaction
  if (result.startsWith('__BOARD_ONLY__:')) {
    const boardWorkspaceId = result.replace('__BOARD_ONLY__:', '')
    // Re-read user data to get boardOnlyAccess
    const userSnap = await getDoc(userRef)
    const boardOnlyAccess = userSnap.data()?.boardOnlyAccess as { workspaceId: string; projectId: string }[] | undefined
    if (boardOnlyAccess && boardOnlyAccess.length > 0) {
      await setupBoardOnlyUser(db, user.uid, boardOnlyAccess)
    }
    return boardWorkspaceId
  }

  return result
}

export async function setActiveWorkspaceForUser(
  db: Firestore,
  uid: string,
  workspaceId: string,
  opts: { alsoDefaultIfMissing?: boolean } = {}
): Promise<void> {
  const patch: any = {
    activeWorkspaceId: workspaceId,
    updatedAt: serverTimestamp()
  }

  if (opts.alsoDefaultIfMissing) {
    const snap = await getDoc(doc(db, "users", uid))
    const hasDefault = snap.exists() && (snap.data() as any)?.defaultWorkspaceId
    if (!hasDefault) patch.defaultWorkspaceId = workspaceId
  }

  await setDoc(doc(db, "users", uid), patch, { merge: true })
}

/**
 * For board-only users: set their active workspace and project
 * from their boardOnlyAccess entries (don't create a default workspace)
 */
export async function setupBoardOnlyUser(
  db: Firestore,
  uid: string,
  boardOnlyAccess: { workspaceId: string; projectId: string }[]
): Promise<{ workspaceId: string; projectId: string } | null> {
  if (!boardOnlyAccess || boardOnlyAccess.length === 0) return null

  // Use the first board as active (user can switch later)
  const { workspaceId, projectId } = boardOnlyAccess[0]

  await setDoc(doc(db, "users", uid), {
    activeWorkspaceId: workspaceId,
    activeProjectId: projectId,
    updatedAt: serverTimestamp()
  }, { merge: true })

  return { workspaceId, projectId }
}

/**
 * Sets the active project for a workspace member (workspace-scoped).
 * Implements dual-write strategy for backwards compatibility:
 * - Writes to workspaces/{workspaceId}/members/{userId} (new, workspace-scoped)
 * - Also writes to users/{uid} (old, global - for backwards compatibility)
 */
export async function setActiveProjectForWorkspaceMember(
  db: Firestore,
  workspaceId: string,
  userId: string,
  projectId: string | null
): Promise<void> {
  // Write to workspace-scoped location (new)
  await setDoc(
    doc(db, `workspaces/${workspaceId}/members`, userId),
    {
      activeProjectId: projectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  // Also write to global location (old, for backwards compatibility)
  await setDoc(
    doc(db, "users", userId),
    {
      activeProjectId: projectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

// -----------------
// Projects
// -----------------
export async function createProject(
  db: Firestore,
  workspaceId: string,
  userId: string,
  name: string
): Promise<string> {
  const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
  const q = query(projectsRef)
  const snapshot = await getDocs(q)
  const maxOrder = snapshot.docs.reduce((max, doc) => {
    const order = (doc.data() as any).order ?? 0
    return order > max ? order : max
  }, -1)

  const projectRef = doc(projectsRef)
  const projectId = projectRef.id

  const batch = writeBatch(db)

  batch.set(projectRef, {
    id: projectId,
    name,
    workspaceId,
    createdBy: userId,
    order: maxOrder + 1,
    isDefault: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  })

  // Set as active project for the user (dual-write for backwards compatibility)
  // Write to workspace-scoped location (new)
  batch.set(
    doc(db, `workspaces/${workspaceId}/members`, userId),
    {
      activeProjectId: projectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  // Also write to global location (old, for backwards compatibility)
  batch.set(
    doc(db, "users", userId),
    {
      activeProjectId: projectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  await batch.commit()
  return projectId
}

export async function setActiveProject(
  db: Firestore,
  userId: string,
  projectId: string
): Promise<void> {
  await setDoc(
    doc(db, "users", userId),
    {
      activeProjectId: projectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

export async function updateProject(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  updates: { name?: string }
): Promise<void> {
  await setDoc(
    doc(db, `workspaces/${workspaceId}/projects/${projectId}`),
    {
      ...updates,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

export async function updateProjectColumnNames(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  columnNames: Partial<ColumnConfig>
): Promise<void> {
  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)

  // Fetch current project data
  const projectSnap = await getDoc(projectRef)

  if (!projectSnap.exists()) {
    throw new Error('Project not found')
  }

  const projectData = projectSnap.data()
  // Use defaults if columnNames doesn't exist, ensuring all fields are present
  const existingColumnNames = projectData.columnNames || DEFAULT_COLUMN_NAMES

  // Merge existing with new column names
  const updatedColumnNames = {
    ...existingColumnNames,
    ...columnNames
  }

  // Update with merged data
  await setDoc(
    projectRef,
    {
      columnNames: updatedColumnNames,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

// -----------------
// Status Management (New flexible system)
// -----------------

/**
 * Add a new status to a project
 * Admin/owner only
 */
export async function addProjectStatus(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  requestingUserId: string,
  label: string,
  isCompletionState: boolean = false
): Promise<string> {
  // PERMISSION CHECK: Verify user is owner or admin
  await verifyAdminPermission(db, workspaceId, requestingUserId)

  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
  const projectSnap = await getDoc(projectRef)

  if (!projectSnap.exists()) {
    throw new Error('Project not found')
  }

  const projectData = projectSnap.data()
  const existingStatuses = projectData.statuses || DEFAULT_STATUSES

  // Validate label uniqueness
  if (existingStatuses.some((s: StatusDefinition) => s.label.toLowerCase() === label.toLowerCase())) {
    throw new Error('A status with this name already exists')
  }

  // Generate new status ID
  const newStatusId = `status_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // Create new status
  const newStatus: StatusDefinition = {
    id: newStatusId,
    label,
    order: existingStatuses.length,
    isCompletionState
  }

  // If this is a completion state, unmark all other completion states
  const updatedStatuses = isCompletionState
    ? [...existingStatuses.map((s: StatusDefinition) => ({ ...s, isCompletionState: false })), newStatus]
    : [...existingStatuses, newStatus]

  await setDoc(
    projectRef,
    {
      statuses: updatedStatuses,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  return newStatusId
}

/**
 * Update a status label
 * Admin/owner only
 */
export async function updateProjectStatus(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  requestingUserId: string,
  statusId: string,
  updates: { label?: string; color?: string }
): Promise<void> {
  // PERMISSION CHECK: Verify user is owner or admin
  await verifyAdminPermission(db, workspaceId, requestingUserId)

  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
  const projectSnap = await getDoc(projectRef)

  if (!projectSnap.exists()) {
    throw new Error('Project not found')
  }

  const projectData = projectSnap.data()
  const existingStatuses = projectData.statuses || DEFAULT_STATUSES

  const statusIndex = existingStatuses.findIndex((s: StatusDefinition) => s.id === statusId)
  if (statusIndex === -1) {
    throw new Error('Status not found')
  }

  // Validate label uniqueness if updating label
  if (updates.label) {
    const labelExists = existingStatuses.some(
      (s: StatusDefinition, idx: number) =>
        idx !== statusIndex && s.label.toLowerCase() === updates.label!.toLowerCase()
    )
    if (labelExists) {
      throw new Error('A status with this name already exists')
    }
  }

  const updatedStatuses = existingStatuses.map((s: StatusDefinition, idx: number) =>
    idx === statusIndex ? { ...s, ...updates } : s
  )

  await setDoc(
    projectRef,
    {
      statuses: updatedStatuses,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

/**
 * Toggle completion state for a status
 * Admin/owner only
 */
export async function toggleStatusCompletion(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  requestingUserId: string,
  statusId: string
): Promise<void> {
  // PERMISSION CHECK: Verify user is owner or admin
  await verifyAdminPermission(db, workspaceId, requestingUserId)

  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
  const projectSnap = await getDoc(projectRef)

  if (!projectSnap.exists()) {
    throw new Error('Project not found')
  }

  const projectData = projectSnap.data()
  const existingStatuses = projectData.statuses || DEFAULT_STATUSES

  const targetStatus = existingStatuses.find((s: StatusDefinition) => s.id === statusId)
  if (!targetStatus) {
    throw new Error('Status not found')
  }

  // Toggle completion state
  const newCompletionState = !targetStatus.isCompletionState

  // Update statuses: unmark all others if marking this one as completion
  const updatedStatuses = existingStatuses.map((s: StatusDefinition) => {
    if (s.id === statusId) {
      return { ...s, isCompletionState: newCompletionState }
    }
    // Unmark other completion states if we're marking this one
    if (newCompletionState && s.isCompletionState) {
      return { ...s, isCompletionState: false }
    }
    return s
  })

  await setDoc(
    projectRef,
    {
      statuses: updatedStatuses,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  // Update completedAt for all tasks in this column
  // This ensures existing tasks get their completedAt synced when column completion state changes
  const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
  const tasksQuery = query(tasksRef, where('status', '==', statusId))
  const tasksSnap = await getDocs(tasksQuery)

  if (tasksSnap.docs.length > 0) {
    const batch = writeBatch(db)
    tasksSnap.docs.forEach(taskDoc => {
      batch.update(taskDoc.ref, {
        completedAt: newCompletionState ? serverTimestamp() : null,
        updatedAt: serverTimestamp()
      })
    })
    await batch.commit()

    // Clean up reminders for all tasks in this column when marked as completion state
    if (newCompletionState) {
      tasksSnap.docs.forEach(taskDoc => {
        deleteTaskReminders(db, taskDoc.id).catch((err) => {
          console.error("[toggleStatusCompletion] Failed to delete task reminders:", err)
        })
      })
    }
  }
}

/**
 * Delete a status and migrate tasks to another status
 * Admin/owner only
 */
export async function deleteProjectStatus(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  requestingUserId: string,
  statusIdToDelete: string,
  migrateToStatusId: string,
  deleteAllTasks: boolean = false
): Promise<void> {
  // PERMISSION CHECK: Verify user is owner or admin
  await verifyAdminPermission(db, workspaceId, requestingUserId)

  // Validate we're not deleting the last status
  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
  const projectSnap = await getDoc(projectRef)

  if (!projectSnap.exists()) {
    throw new Error('Project not found')
  }

  const projectData = projectSnap.data()
  const existingStatuses = projectData.statuses || DEFAULT_STATUSES

  if (existingStatuses.length <= 1) {
    throw new Error('Cannot delete the last status')
  }

  const statusToDelete = existingStatuses.find((s: StatusDefinition) => s.id === statusIdToDelete)
  if (!statusToDelete) {
    throw new Error('Status to delete not found')
  }

  // Only validate migration if not deleting all tasks
  if (!deleteAllTasks) {
    if (statusIdToDelete === migrateToStatusId) {
      throw new Error('Cannot migrate to the same status being deleted')
    }

    const migrateToStatus = existingStatuses.find((s: StatusDefinition) => s.id === migrateToStatusId)
    if (!migrateToStatus) {
      throw new Error('Migration target status not found')
    }
  }

  // Get all tasks with the status to delete
  const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
  const tasksQuery = query(tasksRef, where("status", "==", statusIdToDelete))
  const tasksSnapshot = await getDocs(tasksQuery)

  // Execute in transaction
  await runTransaction(db, async (transaction) => {
    if (deleteAllTasks) {
      // Delete all tasks in this status
      tasksSnapshot.forEach((taskDoc) => {
        transaction.delete(taskDoc.ref)
      })
    } else {
      // Migrate all tasks to new status
      tasksSnapshot.forEach((taskDoc) => {
        transaction.update(taskDoc.ref, {
          status: migrateToStatusId,
          updatedAt: serverTimestamp()
        })
      })
    }

    // Remove status from project
    const updatedStatuses = existingStatuses
      .filter((s: StatusDefinition) => s.id !== statusIdToDelete)
      .map((s: StatusDefinition, idx: number) => ({ ...s, order: idx })) // Reorder

    transaction.update(projectRef, {
      statuses: updatedStatuses,
      updatedAt: serverTimestamp()
    })
  })

  // Clean up reminders for deleted tasks (non-blocking)
  if (deleteAllTasks && tasksSnapshot.docs.length > 0) {
    tasksSnapshot.docs.forEach((taskDoc) => {
      deleteTaskReminders(db, taskDoc.id).catch((err) => {
        console.error("[deleteProjectStatus] Failed to delete task reminders:", err)
      })
    })
  }
}

/**
 * Reorder statuses
 * Admin/owner only
 */
export async function reorderProjectStatuses(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  requestingUserId: string,
  newOrder: string[] // Array of status IDs in new order
): Promise<void> {
  // PERMISSION CHECK: Verify user is owner or admin
  await verifyAdminPermission(db, workspaceId, requestingUserId)

  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
  const projectSnap = await getDoc(projectRef)

  if (!projectSnap.exists()) {
    throw new Error('Project not found')
  }

  const projectData = projectSnap.data()
  const existingStatuses = projectData.statuses || DEFAULT_STATUSES

  // Validate that all status IDs are present
  if (newOrder.length !== existingStatuses.length) {
    throw new Error('Invalid reorder: must include all statuses')
  }

  const existingIds = new Set(existingStatuses.map((s: StatusDefinition) => s.id))
  const newIds = new Set(newOrder)
  if (![...existingIds].every(id => newIds.has(id))) {
    throw new Error('Invalid reorder: status IDs do not match')
  }

  // Create map for quick lookup
  const statusMap = new Map(existingStatuses.map((s: StatusDefinition) => [s.id, s]))

  // Reorder statuses
  const reorderedStatuses = newOrder.map((id, index) => ({
    ...statusMap.get(id)!,
    order: index
  }))

  await setDoc(
    projectRef,
    {
      statuses: reorderedStatuses,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
}

/**
 * Helper: Verify admin permission
 */
async function verifyAdminPermission(
  db: Firestore,
  workspaceId: string,
  userId: string
): Promise<void> {
  const memberRef = doc(db, `workspaces/${workspaceId}/members/${userId}`)
  const memberSnap = await getDoc(memberRef)

  if (!memberSnap.exists()) {
    throw new Error('Permission denied: User is not a workspace member')
  }

  const memberRole = memberSnap.data().role
  if (memberRole !== 'owner' && memberRole !== 'admin') {
    throw new Error('Permission denied: Only workspace owners and admins can manage statuses')
  }
}

export async function deleteProject(
  db: Firestore,
  workspaceId: string,
  projectId: string
): Promise<void> {
  // PHASE 1: Read all data needed for the transaction
  // Get all tasks to delete
  const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
  const tasksSnapshot = await getDocs(tasksRef)

  // Get all workspace members
  const membersRef = collection(db, `workspaces/${workspaceId}/members`)
  const membersSnapshot = await getDocs(membersRef)

  // Find which members have this project as their activeProjectId
  const affectedUserIds: string[] = []
  for (const memberDoc of membersSnapshot.docs) {
    const userId = memberDoc.data().userId
    if (!userId) continue  // Skip members without valid userId

    const userRef = doc(db, "users", userId)
    const userSnap = await getDoc(userRef)

    if (userSnap.exists()) {
      const userData = userSnap.data() as any
      if (userData.activeProjectId === projectId) {
        affectedUserIds.push(userId)
      }
    }
  }

  // Find the next available project to reassign affected members
  let nextProjectId: string | null = null
  if (affectedUserIds.length > 0) {
    const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
    const projectsSnapshot = await getDocs(query(projectsRef))

    // Find first project that's not the one being deleted
    for (const projectDoc of projectsSnapshot.docs) {
      if (projectDoc.id !== projectId) {
        nextProjectId = projectDoc.id
        break
      }
    }
  }

  // PHASE 2: Execute all writes in a transaction for atomicity
  await runTransaction(db, async (transaction) => {
    // Delete all tasks
    tasksSnapshot.forEach((taskDoc) => {
      transaction.delete(taskDoc.ref)
    })

    // Delete the project document
    transaction.delete(doc(db, `workspaces/${workspaceId}/projects/${projectId}`))

    // Update all affected users' activeProjectId
    for (const userId of affectedUserIds) {
      transaction.update(doc(db, "users", userId), {
        activeProjectId: nextProjectId,
        updatedAt: serverTimestamp()
      })
    }
  })

  // Clean up reminders for all deleted tasks (non-blocking)
  if (tasksSnapshot.docs.length > 0) {
    tasksSnapshot.docs.forEach((taskDoc) => {
      deleteTaskReminders(db, taskDoc.id).catch((err) => {
        console.error("[deleteProject] Failed to delete task reminders:", err)
      })
    })
  }
}

// -----------------
// Tasks
// -----------------
type CreateTaskArgs = {
  workspaceId: string
  projectId: string
  userId: string
  title: string
  description?: string
  descriptionHtml?: string  // Rich text description in HTML format (from Tiptap)
  descriptionMentions?: { userId: string; displayName: string }[]  // Users mentioned in description
  priority?: TaskPriority
  status?: TaskStatus
  color?: string | null
  startDate?: any
  startTime?: string | null
  endDate?: any
  endTime?: string | null
  assignees?: string[]
  tags?: string[]
  subtasks?: SubtaskDoc[]
  links?: LinkDoc[]
  mailAttachments?: MailAttachmentDoc[]
  assets?: FileAttachment[]  // Task-level file/image attachments
  capturedBy?: string       // User ID who captured task from email
  capturedAt?: any          // Timestamp when task was captured
  captureContext?: string   // User's additional notes during capture
}

export async function createTask(
  db: Firestore,
  args: CreateTaskArgs
): Promise<string> {
  const {
    workspaceId,
    projectId,
    userId,
    title,
    description = "",
    descriptionHtml,
    descriptionMentions,
    priority = "standard",
    status = "not_started",
    color = null,
    startDate = null,
    startTime = null,
    endDate = null,
    endTime = null,
    assignees = [],
    tags = [],
    subtasks = [],
    links = [],
    mailAttachments = [],
    assets = [],
    capturedBy,
    capturedAt,
    captureContext
  } = args

  // Auto-assign to creator if no assignees specified
  const finalAssignees = assignees.length > 0 ? assignees : [userId]

  // Get max order for the status column
  const tasksRef = collection(
    db,
    `workspaces/${workspaceId}/projects/${projectId}/tasks`
  )
  const q = query(tasksRef, where("status", "==", status))
  const snapshot = await getDocs(q)
  const maxOrder = snapshot.docs.reduce((max, doc) => {
    const order = (doc.data() as any).order ?? 0
    return order > max ? order : max
  }, -1)

  // Check if target status is a completion state
  const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
  const projectSnap = await getDoc(projectRef)
  const projectData = projectSnap.data()
  const statuses = projectData?.statuses || DEFAULT_STATUSES
  const targetStatus = statuses.find((s: StatusDefinition) => s.id === status)
  const isCompletionState = targetStatus?.isCompletionState || false

  const taskRef = doc(tasksRef)
  const taskId = taskRef.id

  await setDoc(taskRef, {
    id: taskId,
    projectId,
    workspaceId,
    title,
    description,
    ...(descriptionHtml && { descriptionHtml }),
    ...(descriptionMentions && descriptionMentions.length > 0 && { descriptionMentions }),
    status,
    priority,
    color,
    order: maxOrder + 1,
    startDate,
    startTime,
    endDate,
    endTime,
    assignees: finalAssignees,
    followers: [userId],  // Creator auto-follows the task
    tags,
    subtasks,
    links,
    mailAttachments,
    ...(assets.length > 0 && { assets }),
    createdBy: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: isCompletionState ? serverTimestamp() : null,
    lastDueSoonNotificationAt: null,
    lastDayOfNotificationAt: null,
    lastOverdueNotificationAt: null,
    isArchived: false,
    ...(capturedBy && { capturedBy }),
    ...(capturedAt && { capturedAt }),
    ...(captureContext && { captureContext })
  })

  return taskId
}

export async function updateTask(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  updates: Partial<Omit<TaskDoc, "id" | "projectId" | "workspaceId" | "createdBy" | "createdAt">>
): Promise<{ remindersDeleted: number }> {
  const taskRef = doc(
    db,
    `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`
  )

  // Handle auto-follow/unfollow for assignee changes
  if (updates.assignees) {
    try {
      // Get current task to compare assignees
      const taskSnap = await getDoc(taskRef)
      if (taskSnap.exists()) {
        const currentTask = taskSnap.data() as TaskDoc
        const oldAssignees = currentTask.assignees || []
        const newAssignees = updates.assignees || []

        // Find added and removed assignees
        const addedAssignees = newAssignees.filter(uid => !oldAssignees.includes(uid))
        const removedAssignees = oldAssignees.filter(uid => !newAssignees.includes(uid))

        // Import auto-follow functions dynamically to avoid circular dependency
        const { autoFollowTask, autoUnfollowTask } = await import("./taskFollowers")

        // Auto-follow newly assigned users (non-blocking)
        addedAssignees.forEach(userId => {
          autoFollowTask(taskId, projectId, workspaceId, userId).catch(err =>
            console.error("[updateTask] Auto-follow failed:", err)
          )
        })

        // Auto-unfollow removed users (non-blocking)
        removedAssignees.forEach(userId => {
          autoUnfollowTask(taskId, projectId, workspaceId, userId).catch(err =>
            console.error("[updateTask] Auto-unfollow failed:", err)
          )
        })
      }
    } catch (error) {
      console.error("[updateTask] Error handling assignee changes:", error)
      // Continue with update even if auto-follow fails
    }
  }

  // Reset due date reminder timestamps when endDate changes
  // This ensures the new due date gets fresh reminders
  // Filter out undefined values - Firestore rejects them in setDoc
  const filteredUpdates = Object.fromEntries(
    Object.entries(updates).filter(([_, v]) => v !== undefined)
  )
  const finalUpdates: any = { ...filteredUpdates }
  if (updates.endDate !== undefined) {
    finalUpdates.lastDueSoonNotificationAt = null
    finalUpdates.lastDayOfNotificationAt = null
    finalUpdates.lastOverdueNotificationAt = null
  }

  // Handle completedAt when status changes
  // This ensures completedAt is synced for checkbox toggles and any status update
  let isMovingToCompletionState = false
  if (updates.status !== undefined) {
    const projectRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}`)
    const projectSnap = await getDoc(projectRef)
    if (projectSnap.exists()) {
      const projectData = projectSnap.data()
      const statuses = projectData.statuses || DEFAULT_STATUSES
      const targetStatus = statuses.find((s: StatusDefinition) => s.id === updates.status)

      if (targetStatus) {
        isMovingToCompletionState = targetStatus.isCompletionState
        finalUpdates.completedAt = isMovingToCompletionState
          ? serverTimestamp()
          : null
      }
    }
  }

  await setDoc(
    taskRef,
    {
      ...finalUpdates,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )

  // Sync task title to reminders when title changes (non-blocking)
  if (updates.title) {
    updateTaskRemindersTitle(db, taskId, updates.title).catch((err) => {
      console.error("[updateTask] Failed to sync reminder titles:", err)
    })
  }

  // Recalculate attachment count when description changes (may have added/removed images)
  if (updates.descriptionHtml !== undefined) {
    recalculateTaskAttachmentCount(db, workspaceId, projectId, taskId).catch((err) => {
      console.error("[updateTask] Failed to recalculate attachment count:", err)
    })
  }

  // Clean up reminders when task is archived or completed
  // Count them first so we can show user feedback
  let remindersDeleted = 0
  if (updates.isArchived === true || isMovingToCompletionState) {
    try {
      // Count pending reminders before deleting
      const remindersQuery = query(
        collection(db, "reminders"),
        where("taskId", "==", taskId),
        where("status", "==", "pending")
      )
      const remindersSnap = await getDocs(remindersQuery)
      remindersDeleted = remindersSnap.docs.length

      // Delete all reminders for this task (including non-pending for cleanup)
      if (remindersDeleted > 0) {
        await deleteTaskReminders(db, taskId)
      }
    } catch (err) {
      console.error("[updateTask] Failed to delete task reminders:", err)
    }
  }

  return { remindersDeleted }
}

export async function deleteTask(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string
): Promise<void> {
  const taskRef = doc(
    db,
    `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`
  )
  await writeBatch(db).delete(taskRef).commit()

  // Clean up all reminders for this task (non-blocking)
  deleteTaskReminders(db, taskId).catch((err) => {
    console.error("[deleteTask] Failed to delete task reminders:", err)
  })
}

/**
 * Fetch a single task by ID
 * Used for opening tasks from notifications without context switching
 */
export async function getTaskById(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string
): Promise<TaskDoc | null> {
  const taskRef = doc(
    db,
    `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`
  )
  const taskSnap = await getDoc(taskRef)

  if (!taskSnap.exists()) {
    return null
  }

  return {
    id: taskSnap.id,
    ...taskSnap.data()
  } as TaskDoc
}

export async function moveTask(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  newStatus: TaskStatus,
  newOrder: number,
  isCompletionState: boolean
): Promise<{ remindersDeleted: number }> {
  const updates: any = {
    status: newStatus,
    order: newOrder,
    updatedAt: serverTimestamp()
  }

  // Set completedAt based on whether target column is a completion state
  // Note: updateTask will handle reminder deletion when isCompletionState is true
  if (isCompletionState) {
    updates.completedAt = serverTimestamp()
  } else {
    updates.completedAt = null
  }

  return await updateTask(db, workspaceId, projectId, taskId, updates)
}

/**
 * Move a task from one project to another within the same workspace
 */
export async function moveTaskToProject(
  db: Firestore,
  workspaceId: string,
  sourceProjectId: string,
  targetProjectId: string,
  taskId: string
): Promise<string> {
  return await runTransaction(db, async (transaction) => {
    // Get the source task
    const sourceTaskRef = doc(
      db,
      `workspaces/${workspaceId}/projects/${sourceProjectId}/tasks/${taskId}`
    )
    const sourceTaskSnap = await transaction.get(sourceTaskRef)

    if (!sourceTaskSnap.exists()) {
      throw new Error("Task not found")
    }

    const sourceTaskData = sourceTaskSnap.data() as TaskDoc

    // Get target project to validate status exists
    const targetProjectRef = doc(db, `workspaces/${workspaceId}/projects/${targetProjectId}`)
    const targetProjectSnap = await transaction.get(targetProjectRef)

    if (!targetProjectSnap.exists()) {
      throw new Error("Target project not found")
    }

    const targetProjectData = targetProjectSnap.data() as ProjectDoc
    const targetStatuses = targetProjectData.statuses || DEFAULT_STATUSES

    // Check if source task's status exists in target project
    const statusExists = targetStatuses.some(s => s.id === sourceTaskData.status)

    // Determine the final status to use
    let finalStatus = sourceTaskData.status
    if (!statusExists) {
      // Find first non-completion status, or fallback to first status
      const defaultStatus = targetStatuses.find(s => !s.isCompletionState) || targetStatuses[0]
      finalStatus = defaultStatus.id
    }

    // Get max order in target project for the validated status
    const targetTasksRef = collection(
      db,
      `workspaces/${workspaceId}/projects/${targetProjectId}/tasks`
    )
    const targetTasksQuery = query(targetTasksRef, where("status", "==", finalStatus))
    const targetTasksSnap = await getDocs(targetTasksQuery)
    const maxOrder = targetTasksSnap.docs.reduce((max, doc) => {
      const order = (doc.data() as any).order ?? 0
      return order > max ? order : max
    }, -1)

    // Create new task in target project with validated status
    const newTaskRef = doc(targetTasksRef)
    const newTaskId = newTaskRef.id

    transaction.set(newTaskRef, {
      ...sourceTaskData,
      id: newTaskId,
      projectId: targetProjectId,
      status: finalStatus,  // Use validated status
      order: maxOrder + 1,
      updatedAt: serverTimestamp()
    })

    // Delete task from source project
    transaction.delete(sourceTaskRef)

    return newTaskId
  })
}

/**
 * Create an in-app notification for a user
 */
export async function createInAppNotification(
  db: Firestore,
  workspaceId: string,
  userId: string,
  notification: {
    type: string
    taskId?: string
    taskTitle?: string
    projectId?: string
    workspaceId: string
    actorId?: string
    actorName?: string
    changes?: any[]
    eventId: string
    metadata?: Record<string, any>
  }
): Promise<string> {
  console.log('[createInAppNotification] START', {
    workspaceId,
    userId,
    type: notification.type,
    taskId: notification.taskId,
    taskTitle: notification.taskTitle,
    projectId: notification.projectId,
    eventId: notification.eventId
  })

  try {
    const notifRef = doc(collection(db, `workspaces/${workspaceId}/members/${userId}/notifications`))
    const path = `workspaces/${workspaceId}/members/${userId}/notifications/${notifRef.id}`

    console.log('[createInAppNotification] Firestore path:', path)

    // Filter out undefined values to prevent Firestore errors
    const docData = Object.fromEntries(
      Object.entries({
        ...notification,
        read: false,
        createdAt: serverTimestamp()
      }).filter(([_, value]) => value !== undefined)
    )

    console.log('[createInAppNotification] Document data:', {
      type: docData.type,
      taskId: docData.taskId,
      taskTitle: docData.taskTitle,
      projectId: docData.projectId,
      workspaceId: docData.workspaceId,
      actorId: docData.actorId,
      actorName: docData.actorName,
      eventId: docData.eventId,
      read: docData.read,
      hasChanges: !!docData.changes,
      changesCount: docData.changes?.length
    })

    await setDoc(notifRef, docData)

    console.log('[createInAppNotification] SUCCESS - Document created:', {
      docId: notifRef.id,
      path,
      workspaceId,
      userId,
      type: notification.type
    })

    return notifRef.id
  } catch (error) {
    console.error('[createInAppNotification] ERROR:', error, {
      workspaceId,
      userId,
      type: notification.type,
      taskId: notification.taskId,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorCode: (error as any)?.code,
      errorStack: error instanceof Error ? error.stack : undefined
    })
    throw error
  }
}

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(
  db: Firestore,
  workspaceId: string,
  userId: string,
  notificationId: string
): Promise<void> {
  await setDoc(
    doc(db, `workspaces/${workspaceId}/members/${userId}/notifications/${notificationId}`),
    { read: true },
    { merge: true }
  )
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllNotificationsAsRead(
  db: Firestore,
  workspaceId: string,
  userId: string
): Promise<void> {
  const notificationsRef = collection(db, `workspaces/${workspaceId}/members/${userId}/notifications`)
  const unreadQuery = query(notificationsRef, where("read", "==", false))
  const snapshot = await getDocs(unreadQuery)

  if (snapshot.empty) return

  const batch = writeBatch(db)
  snapshot.docs.forEach((doc) => {
    batch.update(doc.ref, { read: true })
  })

  await batch.commit()
}

/**
 * Delete a notification
 */
export async function deleteNotification(
  db: Firestore,
  workspaceId: string,
  userId: string,
  notificationId: string
): Promise<void> {
  await writeBatch(db)
    .delete(doc(db, `workspaces/${workspaceId}/members/${userId}/notifications/${notificationId}`))
    .commit()
}



// -----------------
// Invite Validation
// -----------------
async function validateInviteRequest(
  db: Firestore,
  workspaceId: string,
  inviterUserId: string,
  inviterEmail: string,
  targetEmail: string
): Promise<void> {
  const normalizedTargetEmail = normEmail(targetEmail)
  const normalizedInviterEmail = normEmail(inviterEmail)

  // Check 1: Validate inviter has permission (admin or owner)
  // Note: We assume anyone who can access this function is already a workspace member
  const inviterMemberRef = doc(db, `workspaces/${workspaceId}/members/${inviterUserId}`)
  const inviterMemberSnap = await getDoc(inviterMemberRef)

  if (!inviterMemberSnap.exists()) {
    // This should rarely happen - it means data is inconsistent
    throw new Error("PERMISSION_DENIED: Only workspace owners and admins can invite members")
  }

  const inviterRole = inviterMemberSnap.data().role
  if (inviterRole !== "owner" && inviterRole !== "admin") {
    throw new Error("PERMISSION_DENIED: Only workspace owners and admins can invite members")
  }

  // Check 2: Prevent self-invite
  if (normalizedTargetEmail === normalizedInviterEmail) {
    throw new Error("SELF_INVITE: You cannot invite yourself")
  }

  // Check 3: Check if target email is already a workspace member
  // First, find user by email
  const usersQuery = query(
    collection(db, "users"),
    where("email", "==", normalizedTargetEmail)
  )
  const usersSnap = await getDocs(usersQuery)

  if (!usersSnap.empty) {
    const targetUserId = usersSnap.docs[0].id
    const targetMemberRef = doc(db, `workspaces/${workspaceId}/members/${targetUserId}`)
    const targetMemberSnap = await getDoc(targetMemberRef)

    if (targetMemberSnap.exists()) {
      throw new Error("ALREADY_MEMBER: This user is already a member of the workspace")
    }
  }

  // Check 4: Check for active pending invite
  const existingInviteQuery = query(
    collection(db, "invites"),
    where("workspaceId", "==", workspaceId),
    where("email", "==", normalizedTargetEmail),
    where("status", "==", "pending")
  )
  const existingInviteSnap = await getDocs(existingInviteQuery)

  if (!existingInviteSnap.empty) {
    // Check if the invite has expired
    const existingInvite = existingInviteSnap.docs[0].data()
    const expiresAt = existingInvite.expiresAt

    if (expiresAt && expiresAt.toMillis() > Date.now()) {
      throw new Error("DUPLICATE_INVITE: An active invite already exists for this email")
    } else {
      // Delete expired invite so a new one can be created
      await writeBatch(db).delete(existingInviteSnap.docs[0].ref).commit()
    }
  }
}

type CreateInviteArgs = {
  workspaceId: string
  workspaceName?: string | null
  inviterName?: string | null
  inviterEmail?: string | null
  inviterUserId: string
  activeProjectId?: string | null
  email: string
  role?: "member" | "admin"
  // New fields for board invites
  inviteType?: "workspace" | "board"
  projectIds?: string[]
  projectNames?: string[]
}

export const normEmail = (e: string) => String(e || "").trim().toLowerCase()

export async function createInviteInDb({
  workspaceId,
  workspaceName = null,
  inviterName = null,
  inviterEmail = null,
  inviterUserId,
  activeProjectId = null,
  email,
  role = "member",
  // New fields for board invites
  inviteType = "workspace",
  projectIds,
  projectNames,
}: CreateInviteArgs) {
  // Board invites must always have role = "member" (board-only users cannot be admins)
  if (inviteType === "board" && role !== "member") {
    console.warn('[createInviteInDb] Forcing member role for board invite')
    role = "member"
  }

  // Validate the invite request before creating
  await validateInviteRequest(
    db,
    workspaceId,
    inviterUserId,
    inviterEmail || "",
    email
  )

  const expiresAt = Timestamp.fromDate(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  )

  // Build invite document with optional board invite fields
  const inviteData: Record<string, any> = {
    workspaceId,
    workspaceName,
    inviterName,
    inviterEmail,
    inviterUserId,
    activeProjectId, // Store inviter's active project for UX context
    email: normEmail(email), // Normalize email for consistency
    role,
    inviteType, // 'workspace' or 'board'
    status: "pending",
    createdAt: serverTimestamp(),
    expiresAt
  }

  // Add board-specific fields if it's a board invite
  if (inviteType === "board" && projectIds && projectIds.length > 0) {
    inviteData.projectIds = projectIds
    inviteData.projectNames = projectNames || []
  }

  const docRef = await addDoc(collection(db, "invites"), inviteData)

  return docRef.id // <- inviteId
}

// -----------------
// Member Management
// -----------------
export async function removeMemberFromWorkspace(
  db: Firestore,
  workspaceId: string,
  userId: string,
  transferTasksTo?: string | null
): Promise<void> {
  const batch = writeBatch(db)

  // Get all projects in workspace
  const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
  const projectsSnapshot = await getDocs(projectsRef)

  // Loop through each project and update its tasks
  for (const projectDoc of projectsSnapshot.docs) {
    const projectId = projectDoc.id

    // 1. Unassign user from all assigned tasks in this project
    const assignedTasksQuery = query(
      collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`),
      where("assignees", "array-contains", userId)
    )
    const assignedTasksSnapshot = await getDocs(assignedTasksQuery)

    assignedTasksSnapshot.forEach((taskDoc) => {
      batch.update(taskDoc.ref, {
        assignees: arrayRemove(userId),
        updatedAt: serverTimestamp()
      })
    })

    // 2. Transfer created tasks in this project (if transferTo provided)
    if (transferTasksTo) {
      const createdTasksQuery = query(
        collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`),
        where("createdBy", "==", userId)
      )
      const createdTasksSnapshot = await getDocs(createdTasksQuery)

      createdTasksSnapshot.forEach((taskDoc) => {
        batch.update(taskDoc.ref, {
          createdBy: transferTasksTo,
          updatedAt: serverTimestamp()
        })
      })
    }
  }

  // 3. Delete from workspace subcollection
  batch.delete(doc(db, `workspaces/${workspaceId}/members/${userId}`))

  // 4. Delete from flat memberships
  batch.delete(doc(db, `memberships/${workspaceId}_${userId}`))

  // 5. Remove workspace from user's workspaceIds array
  const userRef = doc(db, `users/${userId}`)
  const userSnap = await getDoc(userRef)

  if (userSnap.exists()) {
    const userData = userSnap.data() as any
    const updates: any = {
      workspaceIds: (userData.workspaceIds || []).filter((id: string) => id !== workspaceId),
      updatedAt: serverTimestamp()
    }

    // If this was their active workspace, clear it
    if (userData.activeWorkspaceId === workspaceId) {
      updates.activeWorkspaceId = null
      updates.activeProjectId = null
    }

    batch.update(userRef, updates)
  }

  await batch.commit()

  // Sync Stripe subscription quantity via background script
  console.log('[removeMember] Member removed, syncing Stripe subscription quantity for workspace:', workspaceId)

  chrome.runtime.sendMessage(
    { type: "SYNC_SUBSCRIPTION_QUANTITY", payload: { workspaceId } },
    (response) => {
      if (response?.ok !== false) {
        console.log('[removeMember] ✅ Successfully synced subscription quantity:', response)
      } else {
        console.error('[removeMember] ❌ Failed to sync subscription quantity:', response?.error)
      }
    }
  )
}

export async function updateMemberRole(
  db: Firestore,
  workspaceId: string,
  userId: string,
  newRole: "member" | "admin"
): Promise<void> {
  const batch = writeBatch(db)

  // Update workspace subcollection
  batch.update(doc(db, `workspaces/${workspaceId}/members/${userId}`), {
    role: newRole
  })

  // Update flat membership
  batch.update(doc(db, `memberships/${workspaceId}_${userId}`), {
    role: newRole
  })

  await batch.commit()
}

/**
 * Remove all board-only access for a user from a workspace
 * Also unassigns the user from all tasks on those boards
 */
export async function removeBoardOnlyAccess(
  firestore: Firestore,
  userId: string,
  workspaceId: string
): Promise<void> {
  const userRef = doc(firestore, "users", userId)
  const userSnap = await getDoc(userRef)

  if (!userSnap.exists()) {
    console.warn('[removeBoardOnlyAccess] User not found:', userId)
    return
  }

  const currentAccess: { workspaceId: string; projectId: string }[] = userSnap.data().boardOnlyAccess || []

  // Get project IDs for this workspace
  const projectIds = currentAccess
    .filter((b) => b.workspaceId === workspaceId)
    .map((b) => b.projectId)

  const batch = writeBatch(firestore)

  // Unassign user from tasks and delete boardMemberships for each accessible project
  for (const projectId of projectIds) {
    // Unassign from tasks
    const tasksQuery = query(
      collection(firestore, `workspaces/${workspaceId}/projects/${projectId}/tasks`),
      where("assignees", "array-contains", userId)
    )
    const tasksSnapshot = await getDocs(tasksQuery)

    tasksSnapshot.forEach((taskDoc) => {
      batch.update(taskDoc.ref, {
        assignees: arrayRemove(userId),
        updatedAt: serverTimestamp()
      })
    })

    // Delete boardMemberships document for this project
    const boardMembershipId = `${workspaceId}_${projectId}_${userId}`
    batch.delete(doc(firestore, "boardMemberships", boardMembershipId))

    // Delete project-level member document
    const projectMemberRef = doc(firestore, `workspaces/${workspaceId}/projects/${projectId}/members`, userId)
    batch.delete(projectMemberRef)
  }

  // Remove boardOnlyAccess entries for this workspace
  const updatedAccess = currentAccess.filter((b) => b.workspaceId !== workspaceId)
  batch.update(userRef, { boardOnlyAccess: updatedAccess })

  await batch.commit()
  console.log('[removeBoardOnlyAccess] Full cleanup complete: removed boardOnlyAccess, boardMemberships, project members, and task assignments for user:', userId, 'from workspace:', workspaceId)
}

/**
 * Add or remove access to a specific board for a board-only member
 */
export async function updateBoardOnlyAccess(
  firestore: Firestore,
  userId: string,
  workspaceId: string,
  projectId: string,
  action: "add" | "remove"
): Promise<void> {
  const userRef = doc(firestore, "users", userId)
  const userSnap = await getDoc(userRef)

  if (!userSnap.exists()) {
    console.warn('[updateBoardOnlyAccess] User not found:', userId)
    return
  }

  const currentAccess: { workspaceId: string; projectId: string; role?: string }[] =
    userSnap.data().boardOnlyAccess || []

  let updatedAccess: { workspaceId: string; projectId: string; role?: string }[]

  if (action === "add") {
    // Check if already has access to this board
    const alreadyHasAccess = currentAccess.some(
      (b) => b.workspaceId === workspaceId && b.projectId === projectId
    )
    if (alreadyHasAccess) {
      console.log('[updateBoardOnlyAccess] User already has access to board:', projectId)
      return
    }
    // Add new board access
    updatedAccess = [...currentAccess, { workspaceId, projectId, role: "member" }]
    await updateDoc(userRef, { boardOnlyAccess: updatedAccess })
  } else {
    // Remove board access with full cleanup
    const batch = writeBatch(firestore)

    // 1. Unassign from tasks on this board
    const tasksQuery = query(
      collection(firestore, `workspaces/${workspaceId}/projects/${projectId}/tasks`),
      where("assignees", "array-contains", userId)
    )
    const tasksSnapshot = await getDocs(tasksQuery)
    tasksSnapshot.forEach((taskDoc) => {
      batch.update(taskDoc.ref, {
        assignees: arrayRemove(userId),
        updatedAt: serverTimestamp()
      })
    })

    // 2. Delete boardMemberships document
    const boardMembershipId = `${workspaceId}_${projectId}_${userId}`
    batch.delete(doc(firestore, "boardMemberships", boardMembershipId))

    // 3. Delete project-level member document
    const projectMemberRef = doc(firestore, `workspaces/${workspaceId}/projects/${projectId}/members`, userId)
    batch.delete(projectMemberRef)

    // 4. Update boardOnlyAccess array
    updatedAccess = currentAccess.filter(
      (b) => !(b.workspaceId === workspaceId && b.projectId === projectId)
    )
    batch.update(userRef, { boardOnlyAccess: updatedAccess })

    await batch.commit()
  }

  console.log(`[updateBoardOnlyAccess] ${action === "add" ? "Added" : "Removed"} board access for user:`, userId, 'board:', projectId)
}

// -----------------
// Comments
// -----------------

export async function createComment(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  comment: {
    content: string
    mentions: MentionData[]
    createdBy: string
    createdByName?: string
    createdByPhoto?: string
    imageUrls?: string[]
    fileAttachments?: FileAttachment[]
  }
): Promise<string> {
  const commentRef = doc(collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`))

  // Build comment data, only including optional fields if they have values
  // Firestore doesn't accept undefined values
  const commentData: Record<string, any> = {
    taskId,
    projectId,
    workspaceId,
    content: comment.content,
    mentions: comment.mentions,
    createdBy: comment.createdBy,
    createdByName: comment.createdByName || "",
    createdByPhoto: comment.createdByPhoto || "",
    createdAt: serverTimestamp(),
    updatedAt: null,
    isEdited: false
  }

  // Only add optional arrays if they exist and have items
  if (comment.imageUrls && comment.imageUrls.length > 0) {
    commentData.imageUrls = comment.imageUrls
  }
  if (comment.fileAttachments && comment.fileAttachments.length > 0) {
    commentData.fileAttachments = comment.fileAttachments
  }

  await setDoc(commentRef, commentData)

  // Update task counts
  const taskRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`)

  // Build update object with commentCount increment
  const updateData: Record<string, any> = {
    commentCount: increment(1)
  }

  // Also update attachment count if there are any attachments (images + files)
  const imageCount = comment.imageUrls?.length || 0
  const fileCount = comment.fileAttachments?.length || 0
  const totalAttachments = imageCount + fileCount

  if (totalAttachments > 0) {
    updateData.attachmentCount = increment(totalAttachments)
  }

  await updateDoc(taskRef, updateData)

  return commentRef.id
}

/**
 * Count images in HTML content by finding <img> tags
 */
function countImagesInHtml(html: string | undefined | null): number {
  if (!html) return 0
  const imgMatches = html.match(/<img[^>]*>/gi)
  return imgMatches ? imgMatches.length : 0
}

/**
 * Recalculate and update the attachment count for a task.
 * Counts: images in description + images in comments + file attachments in comments
 */
export async function recalculateTaskAttachmentCount(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string
): Promise<number> {
  // Get task document to count description images
  const taskRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`)
  const taskSnap = await getDoc(taskRef)

  let totalCount = 0

  if (taskSnap.exists()) {
    const taskData = taskSnap.data()
    // Count images in task description
    totalCount += countImagesInHtml(taskData.descriptionHtml)
    // Count task-level assets (files + images attached directly to task)
    totalCount += (taskData.assets?.length || 0)
  }

  // Query all comments for the task
  const commentsRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`)
  const snapshot = await getDocs(commentsRef)

  // Sum up all attachments from comments (images + files)
  snapshot.docs.forEach(docSnap => {
    const data = docSnap.data()
    totalCount += (data.imageUrls?.length || 0) + (data.fileAttachments?.length || 0)
  })

  // Update task document with the count (only if > 0, otherwise set to null to hide the indicator)
  await setDoc(taskRef, { attachmentCount: totalCount > 0 ? totalCount : null }, { merge: true })

  return totalCount
}

export async function updateComment(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentId: string,
  updates: {
    content?: string
    mentions?: MentionData[]
    imageUrls?: string[]
    fileAttachments?: FileAttachment[]
  }
): Promise<void> {
  const updateData: Record<string, any> = {
    updatedAt: serverTimestamp(),
    isEdited: true
  }

  if (updates.content !== undefined) {
    updateData.content = updates.content
  }
  if (updates.mentions !== undefined) {
    updateData.mentions = updates.mentions
  }
  if (updates.imageUrls !== undefined) {
    updateData.imageUrls = updates.imageUrls
  }
  if (updates.fileAttachments !== undefined) {
    updateData.fileAttachments = updates.fileAttachments
  }

  await updateDoc(
    doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`),
    updateData
  )
}

export async function deleteComment(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentId: string
): Promise<void> {
  // 1. Fetch comment to get attachment URLs before deleting
  const commentRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`)
  const commentSnap = await getDoc(commentRef)

  if (commentSnap.exists()) {
    const comment = commentSnap.data() as CommentDoc

    // 2. Delete images from Firebase Storage
    const imageUrls = comment.imageUrls || []
    for (const url of imageUrls) {
      await deleteImageFromStorage(url)
    }

    // 3. Delete file attachments from Firebase Storage
    const fileAttachments = comment.fileAttachments || []
    for (const file of fileAttachments) {
      await deleteImageFromStorage(file.url)
    }
  }

  // 4. Delete Firestore document
  await deleteDoc(commentRef)

  // 5. Decrement comment count on task
  const taskRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`)
  await updateDoc(taskRef, { commentCount: increment(-1) })
}

export async function getComments(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  limit: number = 5,
  startAfterDoc?: any
): Promise<{ comments: CommentDoc[], lastDoc: any, hasMore: boolean }> {
  let q = query(
    collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`),
    orderBy("createdAt", "desc"),
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    ...(limit ? [limitQuery(limit + 1)] : [])
  )

  const snapshot = await getDocs(q)
  const comments = snapshot.docs.slice(0, limit).map(doc => ({
    id: doc.id,
    ...doc.data()
  } as CommentDoc))

  const hasMore = snapshot.docs.length > limit
  const lastDoc = snapshot.docs[limit - 1]

  return { comments, lastDoc, hasMore }
}

// -----------------
// Saved Filters
// -----------------

/**
 * Remove undefined values from object recursively
 * Firestore doesn't support undefined values, so we need to clean the data
 */
function removeUndefinedFields(obj: any): any {
  if (obj === null || obj === undefined) return null
  if (Array.isArray(obj)) return obj.map(removeUndefinedFields)
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: any = {}
    Object.entries(obj).forEach(([key, value]) => {
      if (value !== undefined) {
        cleaned[key] = removeUndefinedFields(value)
      }
    })
    return cleaned
  }
  return obj
}

export async function createSavedFilter(
  userId: string,
  workspaceId: string,
  name: string,
  viewType: "team" | "my-tasks",
  filterState: any,
  description?: string
): Promise<string> {
  // Clean filterState to remove undefined values (Firestore doesn't support undefined)
  const cleanedFilterState = removeUndefinedFields(filterState)

  const savedFilterRef = await addDoc(collection(db, `users/${userId}/savedFilters`), {
    name,
    description: description || "",
    viewType,
    workspaceId,
    filterState: cleanedFilterState,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastUsedAt: serverTimestamp()
  })
  return savedFilterRef.id
}

export async function updateSavedFilter(
  userId: string,
  filterId: string,
  updates: Partial<{ name: string; description: string; filterState: any }>
): Promise<void> {
  const savedFilterRef = doc(db, `users/${userId}/savedFilters/${filterId}`)

  // Clean filterState if present to remove undefined values
  const cleanedUpdates = { ...updates }
  if (cleanedUpdates.filterState) {
    cleanedUpdates.filterState = removeUndefinedFields(cleanedUpdates.filterState)
  }

  await updateDoc(savedFilterRef, {
    ...cleanedUpdates,
    updatedAt: serverTimestamp()
  })
}

export async function updateSavedFilterLastUsed(
  userId: string,
  filterId: string
): Promise<void> {
  const savedFilterRef = doc(db, `users/${userId}/savedFilters/${filterId}`)
  await updateDoc(savedFilterRef, {
    lastUsedAt: serverTimestamp()
  })
}

export async function deleteSavedFilter(
  userId: string,
  filterId: string
): Promise<void> {
  const savedFilterRef = doc(db, `users/${userId}/savedFilters/${filterId}`)
  await deleteDoc(savedFilterRef)
}

// -----------------
// Reminders
// -----------------

/**
 * Create a reminder for a task
 * Reminders are stored in a top-level collection for efficient cron queries
 */
export async function createReminder(
  db: Firestore,
  data: CreateReminderData
): Promise<string> {
  // Validate fireAt is in the future
  if (data.fireAt <= new Date()) {
    throw new Error("Reminder time must be in the future")
  }

  // Check max reminders per user per task (prevent spam)
  const existingRemindersQuery = query(
    collection(db, "reminders"),
    where("taskId", "==", data.taskId),
    where("userId", "==", data.userId),
    where("status", "==", "pending")
  )
  const existingSnapshot = await getDocs(existingRemindersQuery)

  if (existingSnapshot.docs.length >= 5) {
    throw new Error("Maximum of 5 reminders per task reached")
  }

  const reminderRef = doc(collection(db, "reminders"))

  await setDoc(reminderRef, {
    id: reminderRef.id,
    userId: data.userId,
    workspaceId: data.workspaceId,
    taskId: data.taskId,
    projectId: data.projectId,
    taskTitle: data.taskTitle,
    projectName: data.projectName,
    fireAt: Timestamp.fromDate(data.fireAt),
    status: "pending",
    createdAt: serverTimestamp(),
    createdBy: data.createdBy
  })

  return reminderRef.id
}

/**
 * Delete a reminder (hard delete to prevent DB clogging)
 */
export async function deleteReminder(
  db: Firestore,
  reminderId: string
): Promise<void> {
  await deleteDoc(doc(db, "reminders", reminderId))
}

/**
 * Delete all reminders for a specific task (used when task is deleted)
 */
export async function deleteTaskReminders(
  db: Firestore,
  taskId: string
): Promise<void> {
  const remindersQuery = query(
    collection(db, "reminders"),
    where("taskId", "==", taskId)
  )
  const snapshot = await getDocs(remindersQuery)

  if (snapshot.empty) return

  const batch = writeBatch(db)
  snapshot.docs.forEach((doc) => {
    batch.delete(doc.ref)
  })
  await batch.commit()
}

/**
 * Delete all pending reminders for a user on a specific task
 * Used when task is completed or archived
 */
export async function deleteUserTaskReminders(
  db: Firestore,
  taskId: string,
  userId: string
): Promise<void> {
  const remindersQuery = query(
    collection(db, "reminders"),
    where("taskId", "==", taskId),
    where("userId", "==", userId),
    where("status", "==", "pending")
  )
  const snapshot = await getDocs(remindersQuery)

  if (snapshot.empty) return

  const batch = writeBatch(db)
  snapshot.docs.forEach((doc) => {
    batch.delete(doc.ref)
  })
  await batch.commit()
}

/**
 * Get all reminders for a task (for displaying in task detail)
 * Returns only pending reminders for the specified user
 */
export async function getTaskRemindersForUser(
  db: Firestore,
  taskId: string,
  userId: string
): Promise<Reminder[]> {
  const remindersQuery = query(
    collection(db, "reminders"),
    where("taskId", "==", taskId),
    where("userId", "==", userId),
    where("status", "==", "pending"),
    orderBy("fireAt", "asc")
  )
  const snapshot = await getDocs(remindersQuery)

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data()
  })) as Reminder[]
}

/**
 * Get all pending reminders for a user across all tasks
 * Used for "My Reminders" view
 */
export async function getUserReminders(
  db: Firestore,
  userId: string,
  workspaceId: string
): Promise<Reminder[]> {
  const remindersQuery = query(
    collection(db, "reminders"),
    where("userId", "==", userId),
    where("workspaceId", "==", workspaceId),
    where("status", "==", "pending"),
    orderBy("fireAt", "asc")
  )
  const snapshot = await getDocs(remindersQuery)

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data()
  })) as Reminder[]
}

/**
 * Sync task title to all reminders when task title changes
 * Called automatically by updateTask() when title field is modified
 */
export async function updateTaskRemindersTitle(
  db: Firestore,
  taskId: string,
  newTitle: string
): Promise<void> {
  const remindersQuery = query(
    collection(db, "reminders"),
    where("taskId", "==", taskId)
  )
  const snapshot = await getDocs(remindersQuery)

  if (snapshot.empty) return

  const batch = writeBatch(db)
  snapshot.docs.forEach((reminderDoc) => {
    batch.update(reminderDoc.ref, { taskTitle: newTitle })
  })
  await batch.commit()
}

// -----------------
// Workspace Tags
// -----------------
import type { WorkspaceTagDoc, ProjectTagDoc } from "~/types/tags"
import { getRandomTagColor } from "./tagColors"

/**
 * Get or create a workspace tag
 * Returns the tag with its color, creating it if it doesn't exist
 */
export async function getOrCreateWorkspaceTag(
  workspaceId: string,
  tagName: string,
  userId: string,
  colorKey?: string
): Promise<WorkspaceTagDoc> {
  const normalizedName = tagName.toLowerCase().trim()
  const tagsRef = collection(db, "workspaces", workspaceId, "tags")

  // Check if tag already exists
  const q = query(tagsRef, where("name", "==", normalizedName))
  const snapshot = await getDocs(q)

  if (!snapshot.empty) {
    const existingDoc = snapshot.docs[0]
    return { id: existingDoc.id, ...existingDoc.data() } as WorkspaceTagDoc
  }

  // Create new tag with random color if not provided
  const newTagData = {
    name: normalizedName,
    colorKey: colorKey || getRandomTagColor().key,
    createdAt: serverTimestamp(),
    createdBy: userId
  }

  const docRef = await addDoc(tagsRef, newTagData)
  return {
    id: docRef.id,
    ...newTagData,
    createdAt: Timestamp.now()
  } as WorkspaceTagDoc
}

/**
 * Update a workspace tag's color (creates the tag if it doesn't exist)
 */
export async function updateWorkspaceTagColor(
  workspaceId: string,
  tagName: string,
  colorKey: string,
  userId?: string
): Promise<void> {
  const normalizedName = tagName.toLowerCase().trim()
  const tagsRef = collection(db, "workspaces", workspaceId, "tags")

  const q = query(tagsRef, where("name", "==", normalizedName))
  const snapshot = await getDocs(q)

  if (!snapshot.empty) {
    // Update existing tag
    await updateDoc(snapshot.docs[0].ref, { colorKey })
  } else if (userId) {
    // Create new tag with the specified color
    await addDoc(tagsRef, {
      name: normalizedName,
      colorKey,
      createdAt: serverTimestamp(),
      createdBy: userId
    })
  }
}

/**
 * Get all workspace tags
 */
export async function getWorkspaceTags(workspaceId: string): Promise<WorkspaceTagDoc[]> {
  const tagsRef = collection(db, "workspaces", workspaceId, "tags")
  const snapshot = await getDocs(tagsRef)

  return snapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  })) as WorkspaceTagDoc[]
}

/**
 * Ensure all tags in a list exist in the workspace registry
 * @deprecated Use ensureProjectTagsExist for new tag creation
 */
export async function ensureTagsExist(
  workspaceId: string,
  tagNames: string[],
  userId: string
): Promise<void> {
  for (const tagName of tagNames) {
    await getOrCreateWorkspaceTag(workspaceId, tagName, userId)
  }
}

/**
 * Delete a workspace tag and remove it from ALL tasks across all projects
 * This is a cascade delete operation
 */
export async function deleteWorkspaceTag(
  workspaceId: string,
  tagName: string
): Promise<void> {
  const normalizedName = tagName.toLowerCase().trim()
  const tagsRef = collection(db, "workspaces", workspaceId, "tags")

  // Find and delete the tag document
  const q = query(tagsRef, where("name", "==", normalizedName))
  const snapshot = await getDocs(q)

  if (!snapshot.empty) {
    await deleteDoc(snapshot.docs[0].ref)
    console.log(`Deleted tag "${normalizedName}" from registry`)
  }

  // Find all tasks with this tag across all projects using collectionGroup
  try {
    const tasksQuery = query(
      collectionGroup(db, "tasks"),
      where("workspaceId", "==", workspaceId),
      where("tags", "array-contains", normalizedName)
    )

    const tasksSnapshot = await getDocs(tasksQuery)
    console.log(`Found ${tasksSnapshot.size} tasks with tag "${normalizedName}"`)

    if (!tasksSnapshot.empty) {
      // Remove tag from each task in batches
      const batch = writeBatch(db)
      tasksSnapshot.docs.forEach((taskDoc) => {
        batch.update(taskDoc.ref, { tags: arrayRemove(normalizedName) })
      })
      await batch.commit()
      console.log(`Removed tag "${normalizedName}" from ${tasksSnapshot.size} tasks`)
    }
  } catch (error) {
    console.error("Failed to remove tag from tasks:", error)
    // This likely means the collectionGroup index is missing
    throw error // Re-throw so the UI can show an error
  }
}

/**
 * Rename a workspace tag across all tasks
 * Updates the tag registry and all tasks that use this tag
 */
export async function renameWorkspaceTag(
  workspaceId: string,
  oldTagName: string,
  newTagName: string
): Promise<void> {
  const normalizedOld = oldTagName.toLowerCase().trim()
  const normalizedNew = newTagName.toLowerCase().trim()

  if (normalizedOld === normalizedNew) return
  if (!normalizedNew) throw new Error("Tag name cannot be empty")

  const tagsRef = collection(db, "workspaces", workspaceId, "tags")

  // Check if new name already exists
  const newNameQuery = query(tagsRef, where("name", "==", normalizedNew))
  const existingSnapshot = await getDocs(newNameQuery)
  if (!existingSnapshot.empty) {
    throw new Error("A tag with this name already exists")
  }

  // Find the tag document
  const oldNameQuery = query(tagsRef, where("name", "==", normalizedOld))
  const snapshot = await getDocs(oldNameQuery)

  if (!snapshot.empty) {
    // Update the tag document name
    await updateDoc(snapshot.docs[0].ref, { name: normalizedNew })
    console.log(`Renamed tag "${normalizedOld}" to "${normalizedNew}" in registry`)
  }

  // Find all tasks with this tag and update them
  try {
    const tasksQuery = query(
      collectionGroup(db, "tasks"),
      where("workspaceId", "==", workspaceId),
      where("tags", "array-contains", normalizedOld)
    )

    const tasksSnapshot = await getDocs(tasksQuery)
    console.log(`Found ${tasksSnapshot.size} tasks with tag "${normalizedOld}"`)

    if (!tasksSnapshot.empty) {
      // Remove old tag name
      const batch = writeBatch(db)
      tasksSnapshot.docs.forEach((taskDoc) => {
        batch.update(taskDoc.ref, {
          tags: arrayRemove(normalizedOld)
        })
      })
      await batch.commit()

      // Add new tag name
      const batch2 = writeBatch(db)
      tasksSnapshot.docs.forEach((taskDoc) => {
        batch2.update(taskDoc.ref, {
          tags: arrayUnion(normalizedNew)
        })
      })
      await batch2.commit()
      console.log(`Renamed tag in ${tasksSnapshot.size} tasks`)
    }
  } catch (error) {
    console.error("Failed to rename tag in tasks:", error)
    throw error
  }
}

// -----------------
// Project Tags
// -----------------

/**
 * Get or create a project tag
 * Project tags are scoped to a single project and can be created by any member
 */
export async function getOrCreateProjectTag(
  workspaceId: string,
  projectId: string,
  tagName: string,
  userId: string,
  colorKey?: string
): Promise<ProjectTagDoc> {
  const normalizedName = tagName.toLowerCase().trim()
  const tagsRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tags"
  )

  // Check if tag already exists
  const q = query(tagsRef, where("name", "==", normalizedName))
  const snapshot = await getDocs(q)

  if (!snapshot.empty) {
    const existingDoc = snapshot.docs[0]
    return { id: existingDoc.id, ...existingDoc.data() } as ProjectTagDoc
  }

  // Create new tag with random color if not provided
  const newTagData = {
    name: normalizedName,
    colorKey: colorKey || getRandomTagColor().key,
    createdAt: serverTimestamp(),
    createdBy: userId,
    projectId
  }

  const docRef = await addDoc(tagsRef, newTagData)
  return {
    id: docRef.id,
    ...newTagData,
    createdAt: Timestamp.now()
  } as ProjectTagDoc
}

/**
 * Get all tags for a project
 */
export async function getProjectTags(
  workspaceId: string,
  projectId: string
): Promise<ProjectTagDoc[]> {
  const tagsRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tags"
  )
  const snapshot = await getDocs(tagsRef)

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data()
  })) as ProjectTagDoc[]
}

/**
 * Update a project tag's color
 */
export async function updateProjectTagColor(
  workspaceId: string,
  projectId: string,
  tagName: string,
  colorKey: string,
  userId?: string
): Promise<void> {
  const normalizedName = tagName.toLowerCase().trim()
  const tagsRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tags"
  )

  const q = query(tagsRef, where("name", "==", normalizedName))
  const snapshot = await getDocs(q)

  if (!snapshot.empty) {
    await updateDoc(snapshot.docs[0].ref, { colorKey })
  } else if (userId) {
    // Create new tag with the specified color
    await addDoc(tagsRef, {
      name: normalizedName,
      colorKey,
      createdAt: serverTimestamp(),
      createdBy: userId,
      projectId
    })
  }
}

/**
 * Delete a project tag and remove it from tasks within that project only
 */
export async function deleteProjectTag(
  workspaceId: string,
  projectId: string,
  tagName: string
): Promise<void> {
  const normalizedName = tagName.toLowerCase().trim()
  const tagsRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tags"
  )

  // Find and delete the tag document
  const q = query(tagsRef, where("name", "==", normalizedName))
  const snapshot = await getDocs(q)

  if (snapshot.empty) return

  // Delete the tag document
  await deleteDoc(snapshot.docs[0].ref)

  // Find all tasks in this project with this tag
  const tasksRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tasks"
  )
  const tasksQuery = query(
    tasksRef,
    where("tags", "array-contains", normalizedName)
  )
  const tasksSnapshot = await getDocs(tasksQuery)

  if (tasksSnapshot.empty) return

  // Remove tag from each task
  const batch = writeBatch(db)
  tasksSnapshot.docs.forEach((taskDoc) => {
    batch.update(taskDoc.ref, { tags: arrayRemove(normalizedName) })
  })
  await batch.commit()
}

/**
 * Rename a project-scoped tag.
 * Updates the tag registry and cascades the change to all tasks in the project.
 */
export async function renameProjectTag(
  workspaceId: string,
  projectId: string,
  oldTagName: string,
  newTagName: string
): Promise<void> {
  const normalizedOld = oldTagName.toLowerCase().trim()
  const normalizedNew = newTagName.toLowerCase().trim()

  if (normalizedOld === normalizedNew) return
  if (!normalizedNew) throw new Error("Tag name cannot be empty")

  const tagsRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tags"
  )

  // Check if new name already exists
  const newNameQuery = query(tagsRef, where("name", "==", normalizedNew))
  const existingSnapshot = await getDocs(newNameQuery)
  if (!existingSnapshot.empty) {
    throw new Error("A tag with this name already exists")
  }

  // Find the tag document
  const oldNameQuery = query(tagsRef, where("name", "==", normalizedOld))
  const snapshot = await getDocs(oldNameQuery)

  if (!snapshot.empty) {
    // Update the tag document name
    await updateDoc(snapshot.docs[0].ref, { name: normalizedNew })
    console.log(`Renamed project tag "${normalizedOld}" to "${normalizedNew}" in registry`)
  }

  // Find all tasks in this project with this tag and update them
  const tasksRef = collection(
    db,
    "workspaces",
    workspaceId,
    "projects",
    projectId,
    "tasks"
  )
  const tasksQuery = query(
    tasksRef,
    where("tags", "array-contains", normalizedOld)
  )
  const tasksSnapshot = await getDocs(tasksQuery)

  console.log(`Found ${tasksSnapshot.size} tasks with tag "${normalizedOld}"`)

  if (!tasksSnapshot.empty) {
    // Remove old tag name
    const batch = writeBatch(db)
    tasksSnapshot.docs.forEach((taskDoc) => {
      batch.update(taskDoc.ref, {
        tags: arrayRemove(normalizedOld)
      })
    })
    await batch.commit()

    // Add new tag name
    const batch2 = writeBatch(db)
    tasksSnapshot.docs.forEach((taskDoc) => {
      batch2.update(taskDoc.ref, {
        tags: arrayUnion(normalizedNew)
      })
    })
    await batch2.commit()
    console.log(`Renamed tag in ${tasksSnapshot.size} tasks`)
  }
}

/**
 * Ensure all tags in a list exist in the project's tag registry
 * Creates any missing tags with random colors at the project level
 */
export async function ensureProjectTagsExist(
  workspaceId: string,
  projectId: string,
  tagNames: string[],
  userId: string
): Promise<void> {
  for (const tagName of tagNames) {
    await getOrCreateProjectTag(workspaceId, projectId, tagName, userId)
  }
}