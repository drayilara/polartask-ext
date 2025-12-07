// src/utils/db.ts
import type { User } from "firebase/auth/web-extension"
import {
  arrayUnion,
  arrayRemove,
  collection,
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
  type Firestore
} from "firebase/firestore"
import { db } from "./firebase"
import { CommentDoc, MentionData } from "~/types/comments"
import type { Reminder, CreateReminderData } from "~/types/reminders"

// -----------------
// Types
// -----------------
export type InviteFailureCode =
  | "INVITE_NOT_FOUND"
  | "INVITE_EMAIL_MISMATCH"
  | "INVITE_EXPIRED"
  | "WORKSPACE_NOT_FOUND"
  | "ALREADY_MEMBER"
  | "INTERNAL"

export type InviteFailure = {
  inviteId: string
  code: InviteFailureCode
  message: string
  workspaceId?: string | null
  expectedEmail?: string
  inviterEmail?: string
}

export type ClaimInviteResultOk = { ok: true; workspaceId: string }

export type ClaimInviteResultErr = {
  ok: false
  code: InviteFailureCode
  message: string
  workspaceId?: string | null
  expectedEmail?: string
  inviterEmail?: string
}

export type ClaimInviteResult = ClaimInviteResultOk | ClaimInviteResultErr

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
  createdBy: string
  createdAt: any
  updatedAt: any
  completedAt: any
  isArchived: boolean
  capturedBy?: string        // User ID who captured task from email
  capturedAt?: any           // Timestamp when task was captured
  captureContext?: string    // User's additional notes during capture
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

  // PHASE 1: Read all data needed for the transaction
  // Get all projects in workspace
  const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
  const projectsSnapshot = await getDocs(projectsRef)

  // Get all tasks across all projects
  const allTasksToDelete: any[] = []
  for (const projectDoc of projectsSnapshot.docs) {
    const projectId = projectDoc.id
    const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
    const tasksSnapshot = await getDocs(tasksRef)
    allTasksToDelete.push(...tasksSnapshot.docs)
  }

  // Get all members
  const membersRef = collection(db, `workspaces/${workspaceId}/members`)
  const membersSnapshot = await getDocs(membersRef)

  // Get all flat memberships
  const membershipsQuery = query(
    collection(db, "memberships"),
    where("workspaceId", "==", workspaceId)
  )
  const membershipsSnapshot = await getDocs(membershipsQuery)

  // Get all pending invites
  const invitesQuery = query(
    collection(db, "invites"),
    where("workspaceId", "==", workspaceId)
  )
  const invitesSnapshot = await getDocs(invitesQuery)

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

  // PHASE 2: Execute all writes in a transaction for atomicity
  // Note: Firestore transactions are limited to 500 operations
  // For very large workspaces, this may need to be chunked
  await runTransaction(db, async (transaction) => {
    // Delete all tasks
    allTasksToDelete.forEach((taskDoc) => {
      transaction.delete(taskDoc.ref)
    })

    // Delete all projects
    projectsSnapshot.forEach((projectDoc) => {
      transaction.delete(projectDoc.ref)
    })

    // Delete all members
    membersSnapshot.forEach((memberDoc) => {
      transaction.delete(memberDoc.ref)
    })

    // Delete all flat memberships
    membershipsSnapshot.forEach((membershipDoc) => {
      transaction.delete(membershipDoc.ref)
    })

    // Delete all invites
    invitesSnapshot.forEach((inviteDoc) => {
      transaction.delete(inviteDoc.ref)
    })

    // Update all users (using pre-fetched data from Phase 1)
    for (const { userId, currentActiveWorkspaceId, nextWorkspaceId } of userUpdates) {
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

      transaction.update(userRef, updates)
    }

    // Delete the workspace document
    transaction.delete(workspaceRef)
  })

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

  return await runTransaction(db, async (transaction) => {
    const userSnap = await transaction.get(userRef)
    const u = userSnap.exists() ? (userSnap.data() as any) : {}

    // If workspace already exists, return it immediately
    if (u?.defaultWorkspaceId && u?.activeWorkspaceId) {
      return u.defaultWorkspaceId as string
    }

    // Generate IDs for workspace and project
    const wsRef = doc(collection(db, "workspaces"))
    const workspaceId = wsRef.id

    const projectRef = doc(collection(db, `workspaces/${workspaceId}/projects`))
    const projectId = projectRef.id

    // Create workspace
    transaction.set(wsRef, {
      id: workspaceId,
      name: "Untitled Workspace",
      ownerUid: user.uid,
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
    transaction.set(
      userRef,
      {
        uid: user.uid,
        email: user.email ?? null,
        displayName: user.displayName ?? null,
        photoURL: user.photoURL ?? null,
        defaultWorkspaceId: workspaceId,
        activeWorkspaceId: workspaceId,
        activeProjectId: projectId,
        workspaceIds: arrayUnion(workspaceId),
        notifications: {
          email: {
            enabled: true,
            onAssignedToTask: true,
            onRemovedFromTask: true,
            onCreatedTaskCompleted: true,
            onAssignedTaskCompleted: false,
            onAssignedTaskUpdated: false
          }
        },
        createdAt: u?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    )

    return workspaceId
  })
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
  const finalUpdates: any = { ...updates }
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

// -----------------
// Targeted invite claim (claim exactly one workspace via link)
// -----------------
export async function claimInviteForContext(
  db: Firestore,
  user: User,
  ctx: { inviteId?: string | null; workspaceId?: string | null }
): Promise<ClaimInviteResult> {
  const email = (user.email ?? "").toLowerCase()
  if (!email) return { ok: false, code: "INTERNAL", message: "No email on account." }

  type SnapLite = { id: string; data: () => any; ref: any } | null
  let inviteSnap: SnapLite = null

  if (ctx.inviteId) {
    const ref = doc(db, "invites", ctx.inviteId)
    const snap = await getDoc(ref)
    if (!snap.exists()) {
      return { ok: false, code: "INVITE_NOT_FOUND", message: "Invite not found." }
    }
    inviteSnap = { id: snap.id, data: () => snap.data(), ref: snap.ref }
  }

  if (!inviteSnap && ctx.workspaceId) {
    const snaps = await getDocs(
      query(
        collection(db, "invites"),
        where("email", "==", email),
        where("workspaceId", "==", ctx.workspaceId)
      )
    )
    inviteSnap = snaps.docs[0] ? { id: snaps.docs[0].id, data: () => snaps.docs[0].data(), ref: snaps.docs[0].ref } : null
  }

  if (!inviteSnap) {
    return { ok: false, code: "INVITE_NOT_FOUND", message: "No matching invite for this link." }
  }

  const inv = inviteSnap.data() as any
  const inviteEmail: string = (inv.email ?? "").toLowerCase()
  const inviterEmail: string | undefined = inv.inviterEmail
  const wsId: string = String(inv.workspaceId)
  const role: string = inv.role ?? "member"
  const status: string = inv.status ?? "pending"
  const expiresAt: Timestamp | null = inv.expiresAt ?? null

  if (inviteEmail !== email) {
    return {
      ok: false,
      code: "INVITE_EMAIL_MISMATCH",
      message: "Sign in with the invited email.",
      expectedEmail: inviteEmail,
      inviterEmail,
      workspaceId: wsId
    }
  }

  if (status !== "pending") {
    return {
      ok: false,
      code: "INVITE_NOT_FOUND",
      message: `Invite is ${status}.`,
      expectedEmail: inviteEmail,
      inviterEmail,
      workspaceId: wsId
    }
  }

  // hard fail AND delete expired invites
  if (expiresAt && expiresAt.toMillis() < Date.now()) {
    try {
      await writeBatch(db).delete(inviteSnap.ref).commit()
    } catch { /* best-effort delete */ }
    return {
      ok: false,
      code: "INVITE_EXPIRED",
      message: "Invite link has expired. Ask the admin to resend.",
      expectedEmail: inviteEmail,
      inviterEmail,
      workspaceId: wsId
    }
  }

  const wsRef = doc(db, "workspaces", wsId)
  const wsSnap = await getDoc(wsRef)
  if (!wsSnap.exists()) {
    try {
      await writeBatch(db).delete(inviteSnap.ref).commit()
    } catch {}
    return {
      ok: false,
      code: "WORKSPACE_NOT_FOUND",
      message: "Workspace no longer exists.",
      expectedEmail: inviteEmail,
      inviterEmail,
      workspaceId: wsId
    }
  }

  const flatRef = doc(db, "memberships", `${wsId}_${user.uid}`)
  const flatSnap = await getDoc(flatRef)
  if (flatSnap.exists()) {
    writeBatch(db).delete(inviteSnap.ref).commit().catch(() => {})
    return { ok: true, workspaceId: wsId }
  }

  // happy path
  // Try to use inviter's active project, with graceful fallback to first project
  let targetProjectId: string | null = null

  // Get inviter's active project from invite (optional field)
  const inviteActiveProjectId = inv.activeProjectId ?? null

  const projectsRef = collection(db, `workspaces/${wsId}/projects`)
  const projectsSnapshot = await getDocs(query(projectsRef))

  if (!projectsSnapshot.empty) {
    // GRACEFUL FALLBACK CHAIN:
    // 1. Try inviter's active project (if it exists in workspace)
    if (inviteActiveProjectId) {
      const projectExists = projectsSnapshot.docs.some(doc => doc.id === inviteActiveProjectId)
      if (projectExists) {
        targetProjectId = inviteActiveProjectId
        console.log(`[PolarTask] claimInvite: Using inviter's active project: ${targetProjectId}`)
      } else {
        console.log(`[PolarTask] claimInvite: Inviter's project ${inviteActiveProjectId} not found, falling back to first project`)
      }
    }

    // 2. Fall back to first project if inviter's project doesn't exist or wasn't specified
    if (!targetProjectId) {
      const firstProject = projectsSnapshot.docs[0]
      targetProjectId = firstProject.id
      console.log(`[PolarTask] claimInvite: Using first available project: ${targetProjectId}`)
    }
  }

  // Auto-detect timezone for new member
  const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  const batch = writeBatch(db)
  // Workspace member subcollection (NO timezone - stored in flat membership only)
  batch.set(doc(db, `workspaces/${wsId}/members/${user.uid}`), {
    userId: user.uid,
    role,
    activeProjectId: targetProjectId, // Workspace-scoped active project
    joinedAt: serverTimestamp()
  })
  // Flat membership (timezone ONLY stored here - single source of truth)
  batch.set(flatRef, {
    workspaceId: wsId,
    userId: user.uid,
    role,
    timezone: detectedTimezone,
    joinedAt: serverTimestamp()
  })
  batch.set(
    doc(db, "users", user.uid),
    {
      workspaceIds: arrayUnion(wsId),
      activeWorkspaceId: wsId,
      activeProjectId: targetProjectId,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
  batch.delete(inviteSnap.ref)
  await batch.commit()

  // Sync Stripe subscription quantity via background script
  console.log('[claimInvite] Member added, syncing Stripe subscription quantity for workspace:', wsId)

  chrome.runtime.sendMessage(
    { type: "SYNC_SUBSCRIPTION_QUANTITY", payload: { workspaceId: wsId } },
    (response) => {
      if (response?.ok !== false) {
        console.log('[claimInvite] ✅ Successfully synced subscription quantity:', response)
      } else {
        console.error('[claimInvite] ❌ Failed to sync subscription quantity:', response?.error)
      }
    }
  )

  return { ok: true, workspaceId: wsId }
}

// -----------------
// Notifications (non-blocking logging)
// -----------------
export async function logInviteFailure(
  db: Firestore,
  uid: string,
  failure: {
    code: InviteFailureCode
    message: string
    inviteId?: string | null
    workspaceId?: string | null
    inviterEmail?: string
  }
): Promise<void> {
  await setDoc(
    doc(collection(db, `users/${uid}/notifications`)),
    {
      type: "invite_failure",
      code: failure.code,
      message: failure.message,
      inviteId: failure.inviteId ?? null,
      workspaceId: failure.workspaceId ?? null,
      inviterEmail: failure.inviterEmail ?? null,
      createdAt: serverTimestamp(),
      read: false
    }
  )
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
  role = "member"
}: CreateInviteArgs) {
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

  const docRef = await addDoc(collection(db, "invites"), {
    workspaceId,
    workspaceName,
    inviterName,
    inviterEmail,
    activeProjectId, // Store inviter's active project for UX context
    email: normEmail(email), // Normalize email for consistency
    role,
    status: "pending",
    createdAt: serverTimestamp(),
    expiresAt
  })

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
  }
): Promise<string> {
  const commentRef = doc(collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`))

  const commentData: Omit<CommentDoc, "id"> = {
    taskId,
    projectId,
    workspaceId,
    content: comment.content,
    mentions: comment.mentions,
    createdBy: comment.createdBy,
    createdByName: comment.createdByName || "",
    createdByPhoto: comment.createdByPhoto || "",
    createdAt: serverTimestamp() as any,
    updatedAt: null,
    isEdited: false
  }

  await setDoc(commentRef, commentData)
  return commentRef.id
}

export async function updateComment(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentId: string,
  updates: {
    content: string
    mentions: MentionData[]
  }
): Promise<void> {
  await updateDoc(
    doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`),
    {
      content: updates.content,
      mentions: updates.mentions,
      updatedAt: serverTimestamp(),
      isEdited: true
    }
  )
}

export async function deleteComment(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  commentId: string
): Promise<void> {
  // Hard delete - permanently remove from Firestore
  await deleteDoc(
    doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`)
  )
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