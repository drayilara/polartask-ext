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
  type Firestore
} from "firebase/firestore"
import { db } from "./firebase"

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
export type ProjectDoc = {
  id: string
  name: string
  workspaceId: string
  createdBy: string
  order: number
  isDefault: boolean
  createdAt: any
  updatedAt: any
}

// -----------------
// Tasks
// -----------------
export type TaskStatus = "not_started" | "in_progress" | "done"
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
  tags: string[]
  subtasks: SubtaskDoc[]
  links: LinkDoc[]
  mailAttachments: MailAttachmentDoc[]
  createdBy: string
  createdAt: any
  updatedAt: any
  completedAt: any
  lastDueSoonNotificationAt: any
  lastOverdueNotificationAt: any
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

  // Create workspace
  batch.set(wsRef, {
    id: workspaceId,
    name,
    ownerUid: userId,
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

  // Create member in workspace subcollection
  batch.set(doc(db, `workspaces/${workspaceId}/members/${userId}`), {
    userId,
    role: "owner",
    joinedAt: serverTimestamp()
  })

  // Create flat membership record
  batch.set(doc(db, "memberships", `${workspaceId}_${userId}`), {
    workspaceId,
    userId,
    role: "owner",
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
  workspaceId: string
): Promise<void> {
  // Get all projects in workspace
  const projectsRef = collection(db, `workspaces/${workspaceId}/projects`)
  const projectsSnapshot = await getDocs(projectsRef)

  const batch = writeBatch(db)

  // Delete all tasks in each project
  for (const projectDoc of projectsSnapshot.docs) {
    const projectId = projectDoc.id
    const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
    const tasksSnapshot = await getDocs(tasksRef)

    tasksSnapshot.forEach((taskDoc) => {
      batch.delete(taskDoc.ref)
    })

    // Delete the project
    batch.delete(projectDoc.ref)
  }

  // Delete all members
  const membersRef = collection(db, `workspaces/${workspaceId}/members`)
  const membersSnapshot = await getDocs(membersRef)
  membersSnapshot.forEach((memberDoc) => {
    batch.delete(memberDoc.ref)
  })

  // Delete all flat memberships
  const membershipsQuery = query(
    collection(db, "memberships"),
    where("workspaceId", "==", workspaceId)
  )
  const membershipsSnapshot = await getDocs(membershipsQuery)
  membershipsSnapshot.forEach((membershipDoc) => {
    batch.delete(membershipDoc.ref)
  })

  // Delete all pending invites
  const invitesQuery = query(
    collection(db, "invites"),
    where("workspaceId", "==", workspaceId)
  )
  const invitesSnapshot = await getDocs(invitesQuery)
  invitesSnapshot.forEach((inviteDoc) => {
    batch.delete(inviteDoc.ref)
  })

  // Remove workspace from all users' workspaceIds
  membersSnapshot.forEach((memberDoc) => {
    const userId = memberDoc.data().userId
    batch.update(doc(db, "users", userId), {
      workspaceIds: arrayRemove(workspaceId),
      updatedAt: serverTimestamp()
    })
  })

  // Delete the workspace document
  batch.delete(doc(db, "workspaces", workspaceId))

  await batch.commit()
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

    // Create member in workspace subcollection
    transaction.set(doc(db, `workspaces/${workspaceId}/members/${user.uid}`), {
      userId: user.uid,
      role: "owner",
      joinedAt: serverTimestamp()
    })

    // Create flat membership record
    transaction.set(doc(db, "memberships", `${workspaceId}_${user.uid}`), {
      workspaceId,
      userId: user.uid,
      role: "owner",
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
            onTaskDueSoon: true,
            onTaskOverdue: true,
            onAssignedTaskUpdated: false
          },
          inApp: {
            enabled: true,
            onAssignedToTask: true,
            onRemovedFromTask: true,
            onCreatedTaskCompleted: true,
            onAssignedTaskCompleted: true,
            onTaskDueSoon: true,
            onTaskOverdue: true,
            onAssignedTaskUpdated: true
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

  // Set as active project for the user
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

export async function deleteProject(
  db: Firestore,
  workspaceId: string,
  projectId: string
): Promise<void> {
  const batch = writeBatch(db)

  // Delete all tasks in the project first
  const tasksRef = collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
  const tasksSnapshot = await getDocs(tasksRef)

  tasksSnapshot.forEach((taskDoc) => {
    batch.delete(taskDoc.ref)
  })

  // Delete the project document
  batch.delete(doc(db, `workspaces/${workspaceId}/projects/${projectId}`))

  await batch.commit()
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
    assignees,
    tags,
    subtasks,
    links,
    mailAttachments,
    createdBy: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: null,
    lastDueSoonNotificationAt: null,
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
): Promise<void> {
  const taskRef = doc(
    db,
    `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`
  )

  await setDoc(
    taskRef,
    {
      ...updates,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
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
}

export async function moveTask(
  db: Firestore,
  workspaceId: string,
  projectId: string,
  taskId: string,
  newStatus: TaskStatus,
  newOrder: number
): Promise<void> {
  const updates: any = {
    status: newStatus,
    order: newOrder,
    updatedAt: serverTimestamp()
  }

  // Set completedAt when moving to done
  if (newStatus === "done") {
    updates.completedAt = serverTimestamp()
  } else {
    updates.completedAt = null
  }

  await updateTask(db, workspaceId, projectId, taskId, updates)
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
  const batch = writeBatch(db)
  batch.set(doc(db, `workspaces/${wsId}/members/${user.uid}`), {
    userId: user.uid,
    role,
    joinedAt: serverTimestamp()
  })
  batch.set(flatRef, {
    workspaceId: wsId,
    userId: user.uid,
    role,
    joinedAt: serverTimestamp()
  })
  batch.set(
    doc(db, "users", user.uid),
    {
      workspaceIds: arrayUnion(wsId),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  )
  batch.delete(inviteSnap.ref)
  await batch.commit()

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



type CreateInviteArgs = {
  workspaceId: string
  workspaceName?: string | null
  inviterName?: string | null
  inviterEmail?: string | null
  email: string
  role?: "member" | "admin"
}

export const normEmail = (e: string) => String(e || "").trim().toLowerCase()

export async function createInviteInDb({
  workspaceId,
  workspaceName = null,
  inviterName = null,
  inviterEmail = null,
  email,
  role = "member"
}: CreateInviteArgs) {
  const expiresAt = Timestamp.fromDate(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  )

  const docRef = await addDoc(collection(db, "invites"), {
    workspaceId,
    workspaceName,
    inviterName,
    inviterEmail,
    email,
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