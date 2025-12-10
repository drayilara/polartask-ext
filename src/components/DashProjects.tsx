import { useEffect, useState, useMemo, useRef } from "react"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import { useUser } from "~/hooks/useUser"
import { useProjects } from "~/hooks/useProjects"
import { useCombinedMembers } from "~/hooks/useCombinedMembers"
import { useTasks } from "~/hooks/useTasks"
import { useToast } from "~/hooks/useToast"
import {
  sendAssignmentNotifications,
  sendTaskCompletionNotifications,
  sendTaskUpdateNotifications,
  sendDescriptionMentionNotifications,
  detectAssigneeChanges,
  detectTaskChanges,
  detectNewDescriptionMentions
} from "~/utils/taskNotifications"
import { track } from "~/utils/analytics"
import { db } from "~/utils/firebase"
import { doc, getDoc } from "firebase/firestore"
import { updateProjectColumnNames, updateProjectStatus, toggleStatusCompletion, addProjectStatus, deleteProjectStatus, reorderProjectStatuses, type ColumnConfig, type StatusDefinition, DEFAULT_STATUSES } from "~/utils/db"
import { createCommentWithNotifications } from "~/utils/commentNotifications"
import { cleanupRemovedImages, extractImageUrlsFromHtml, deleteImageFromStorage } from "~/utils/imageCleanup"
import type { PendingComment, MentionData } from "~/types/comments"
import type { TagWithColor } from "~/types/tags"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import Modal from "./Modal"
import KanbanColumn from "./KanbanColumn"
import BoardListView from "./BoardListView"
import CreateTaskDrawer from "./CreateTaskDrawer"
import AddColumnModal from "./AddColumnModal"
import DeleteColumnModal from "./DeleteColumnModal"
import TaskCard from "./TaskCard"
import ConfirmDialog from "./ConfirmDialog"
import CompletionBurst from "./CompletionBurst"
import CompletionToast from "./CompletionToast"
import type { TaskStatus, TaskDoc } from "~/utils/db"

const DEFAULT_COLUMN_NAMES: ColumnConfig = {
  not_started: "Not Started",
  in_progress: "In Progress",
  done: "Done"
}

type DragState = {
  card: TaskDoc
  from: TaskStatus
  originIndex: number
  x: number
  y: number
  dx: number
  dy: number
  h: number
  w: number
  over: TaskStatus
  overIndex: number
}

type DragIntent = {
  card: TaskDoc
  from: TaskStatus
  originIndex: number
  startX: number
  startY: number
  element: HTMLDivElement
}

type ToastState = {
  id: string
  title: string
  from: TaskStatus
  to: TaskStatus
  remindersDeleted?: number
}

type BurstState = {
  id: string
  x: number
  y: number
}

type ModalType = "create" | "edit" | "delete" | null

type DashProjectsProps = {
  filterControls: UseTaskFiltersReturn
  onTaskCountsChange: (counts: { total: number; filtered: number }) => void
  activeProjectId: string | null
  onActiveProjectIdChange: (id: string | null) => void
  projectModalState: { type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }
  onProjectModalStateChange: (state: { type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }) => void
  highlightedTaskId: string | null
  completionStatusIds: string[]
  availableTags: TagWithColor[]
  layoutMode: "grid" | "list"
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
}

export default function DashProjects({
  filterControls,
  onTaskCountsChange,
  activeProjectId,
  onActiveProjectIdChange,
  projectModalState,
  onProjectModalStateChange,
  highlightedTaskId,
  completionStatusIds,
  availableTags,
  layoutMode,
  inReadOnlyMode,
  onTriggerReadOnlyModal
}: DashProjectsProps) {
  const { userDoc } = useUser()
  const { members } = useCombinedMembers(userDoc?.activeWorkspaceId, activeProjectId)
  const { showToast } = useToast()
  const {
    projects,
    loading,
    setActiveProject
  } = useProjects(userDoc?.activeWorkspaceId)

  // Get active project and column names
  const activeProject = useMemo(() => {
    return projects.find((p) => p.id === activeProjectId)
  }, [projects, activeProjectId])

  // Get user role for permission checks
  const { role: currentUserRole } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid, userDoc?.boardOnlyAccess)
  const isAdmin = currentUserRole === "owner" || currentUserRole === "admin"

  // Get statuses (use new flexible system if available, fallback to defaults)
  const statuses: StatusDefinition[] = useMemo(
    () => activeProject?.statuses ?? DEFAULT_STATUSES,
    [activeProject?.statuses]
  )

  // completionStatusIds now passed from parent (Dashboard)

  // Backward compatibility: Get column names for old code paths
  const columnNames: ColumnConfig = useMemo(
    () => ({
      ...DEFAULT_COLUMN_NAMES,
      ...(activeProject?.columnNames ?? {})
    }),
    [activeProject?.columnNames]
  )

  // Handler: Update column name
  const handleUpdateColumnName = async (status: TaskStatus, newName: string) => {
    if (!activeProjectId || !userDoc?.activeWorkspaceId || !userDoc?.uid) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    try {
      await updateProjectStatus(
        db,
        userDoc.activeWorkspaceId,
        activeProjectId,
        userDoc.uid,
        status,
        { label: newName }
      )
    } catch (error) {
      console.error("Failed to update column name:", error)
      throw error
    }
  }

  // Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [taskModalStatus, setTaskModalStatus] = useState<TaskStatus>("not_started")
  const [selectedTask, setSelectedTask] = useState<TaskDoc | null>(null)

  // Delete confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [taskToDelete, setTaskToDelete] = useState<TaskDoc | null>(null)

  // Add column modal state
  const [addColumnModalOpen, setAddColumnModalOpen] = useState(false)

  // Delete column modal state
  const [deleteColumnModalOpen, setDeleteColumnModalOpen] = useState(false)
  const [columnToDelete, setColumnToDelete] = useState<StatusDefinition | null>(null)

  // Fetch tasks for active project
  const { tasksByStatus, createTask, updateTask, deleteTask, moveTask, loading: tasksLoading } = useTasks(
    userDoc?.activeWorkspaceId,
    activeProjectId,
    statuses
  )

  // Apply filters to tasks
  const { filteredTasksByStatus, allTasks, filteredTasks } = useMemo(() => {
    // Combine all tasks from all statuses
    const allTasks = Object.values(tasksByStatus).flat()

    // Apply filters with dynamic completion status IDs
    const filtered = filterControls.applyFilters(allTasks, userDoc?.uid, completionStatusIds)

    // Group filtered tasks back into status buckets
    const filteredByStatus: Record<string, TaskDoc[]> = {}
    statuses.forEach(status => {
      filteredByStatus[status.id] = filtered.filter((t) => t.status === status.id)
    })

    return {
      filteredTasksByStatus: filteredByStatus,
      allTasks,
      filteredTasks: filtered
    }
  }, [tasksByStatus, filterControls, userDoc?.uid, completionStatusIds, statuses])

  // Update task counts when they change
  useEffect(() => {
    onTaskCountsChange({ total: allTasks.length, filtered: filteredTasks.length })
  }, [allTasks.length, filteredTasks.length, onTaskCountsChange])
  // Scroll to highlighted task when notification is clicked
  useEffect(() => {
    if (!highlightedTaskId) return

    // Wait for tasks to load from Firestore before checking
    if (tasksLoading) return

    // First check if task exists in this project at all
    const taskExistsInProject = allTasks.some(t => t.id === highlightedTaskId)

    // If task doesn't exist yet, it might still be loading - wait
    if (!taskExistsInProject) return

    // Task exists - now check if it's visible (not filtered out)
    const taskVisible = filteredTasks.some(t => t.id === highlightedTaskId)

    if (!taskVisible) {
      showToast({
        type: "error",
        message: "Task is hidden by current filters",
        duration: 4000
      })
      return
    }

    // Task is visible - scroll to it
    // Use double requestAnimationFrame to ensure DOM is fully rendered and refs are populated
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const statusIds = statuses.map(s => s.id)
        for (const status of statusIds) {
          const taskElement = cardRefs.current[status]?.[highlightedTaskId]
          if (taskElement) {
            taskElement.scrollIntoView({
              behavior: 'smooth',
              block: 'center'
            })
            break
          }
        }
      })
    })
  }, [highlightedTaskId, allTasks, filteredTasks, tasksLoading, showToast])

  // Custom drag and drop state
  const [drag, setDrag] = useState<DragState | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [bursts, setBursts] = useState<BurstState[]>([])

  // Column reordering state (native HTML5 drag & drop)
  const [draggedStatusId, setDraggedStatusId] = useState<string | null>(null)
  const [dragOverStatusId, setDragOverStatusId] = useState<string | null>(null)

  // Refs for drag and drop
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const cardRefs = useRef<Record<string, Record<string, HTMLDivElement>>>({})

  // Drag intent tracking (for long press detection)
  const dragIntentTimerRef = useRef<number | null>(null)
  const dragIntentRef = useRef<DragIntent | null>(null)


  // Helper: Add completion burst
  const addBurst = (x: number, y: number) => {
    const id = Math.random().toString(36).slice(2)
    setBursts((b) => [...b, { id, x, y }])
    setTimeout(() => setBursts((b) => b.filter((it) => it.id !== id)), 800)
  }

  // Helper: Compute insert index using midpoint rule
  const indexAt = (status: TaskStatus, y: number): number => {
    const entries = Object.entries(cardRefs.current[status] || {})
    if (!entries.length) return 0

    // Sort by DOM position (top)
    const withTop = entries.map(([id, el]) => ({
      id,
      top: el.getBoundingClientRect().top,
      el
    }))
    withTop.sort((a, b) => a.top - b.top)

    // Find first card whose midpoint is below pointer
    for (let i = 0; i < withTop.length; i++) {
      const r = withTop[i].el.getBoundingClientRect()
      const mid = r.top + r.height / 2
      if (y < mid) return i
    }
    return withTop.length
  }

  // Helper: Set card ref
  const setCardRef = (status: TaskStatus, id: string, el: HTMLDivElement | null) => {
    cardRefs.current[status] ||= {}
    if (!el) delete cardRefs.current[status][id]
    else cardRefs.current[status][id] = el
  }

  // Helper: Clear drag intent and cleanup
  const clearDragIntent = () => {
    if (dragIntentTimerRef.current) {
      clearTimeout(dragIntentTimerRef.current)
      dragIntentTimerRef.current = null
    }
    dragIntentRef.current = null

    window.removeEventListener("pointermove", onMoveBeforeDrag)
    window.removeEventListener("pointerup", onUpBeforeDrag)
  }

  // Helper: Actually initiate drag (called after long press or movement threshold)
  const initiateDrag = () => {
    const intent = dragIntentRef.current
    if (!intent) return

    const rect = intent.element.getBoundingClientRect()
    const dx = intent.startX - rect.left
    const dy = intent.startY - rect.top
    const h = rect.height
    const w = rect.width

    setDrag({
      card: intent.card,
      from: intent.from,
      originIndex: intent.originIndex,
      x: intent.startX,
      y: intent.startY,
      dx,
      dy,
      h,
      w,
      over: intent.from,
      overIndex: intent.originIndex
    })

    // Clean up intent
    clearDragIntent()
  }

  // Handler: Detect movement before drag starts
  const onMoveBeforeDrag = (e: PointerEvent) => {
    if (!dragIntentRef.current || drag) return

    const dx = e.clientX - dragIntentRef.current.startX
    const dy = e.clientY - dragIntentRef.current.startY
    const distance = Math.sqrt(dx * dx + dy * dy)

    // If moved more than 5px, start drag immediately
    if (distance > 5) {
      if (dragIntentTimerRef.current) {
        clearTimeout(dragIntentTimerRef.current)
        dragIntentTimerRef.current = null
      }
      initiateDrag()
    }
  }

  // Handler: Detect early release (before long press completes)
  const onUpBeforeDrag = () => {
    if (!dragIntentRef.current || drag) return

    // Quick release - cancel drag intent, let onClick fire
    clearDragIntent()
  }

  // Drag lifecycle: Start (sets up intent, doesn't drag yet)
  const startDrag = (
    e: React.PointerEvent,
    card: TaskDoc,
    from: TaskStatus,
    originIndex: number
  ) => {
    // Ignore if clicking on interactive elements
    const target = e.target as HTMLElement
    if (target.closest("button,input,textarea,a,label")) return

    // Prevent text selection during potential drag
    e.preventDefault()

    // Store drag intent
    dragIntentRef.current = {
      card,
      from,
      originIndex,
      startX: e.clientX,
      startY: e.clientY,
      element: e.currentTarget as HTMLDivElement
    }

    // Start timer for long press detection (150ms)
    dragIntentTimerRef.current = window.setTimeout(() => {
      initiateDrag()
    }, 150)

    // Add window listeners to detect movement or early release
    window.addEventListener("pointermove", onMoveBeforeDrag, { passive: false })
    window.addEventListener("pointerup", onUpBeforeDrag, { passive: true })
  }

  // Window listeners for drag
  useEffect(() => {
    if (!drag) return

    const onMoveWin = (e: PointerEvent) => {
      const x = e.clientX
      const y = e.clientY

      // Which column are we over?
      let over = drag.over
      for (const key of Object.keys(colRefs.current)) {
        const rect = colRefs.current[key as TaskStatus]?.getBoundingClientRect()
        if (!rect) continue
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
          over = key as TaskStatus
          break
        }
      }

      let overIndex = drag.overIndex
      if (over) overIndex = indexAt(over, y)

      setDrag((d) => (d ? { ...d, x, y, over, overIndex } : d))
    }

    const onUpWin = () => {
      if (!drag) return

      const to = drag.over || drag.from
      const dropPoint = { x: drag.x, y: drag.y }
      const toIndex = drag.overIndex ?? 0
      const sameColumn = to === drag.from
      const fromIndex = drag.originIndex

      setDrag(null)
      document.body.style.cursor = ""

      if (sameColumn) {
        // Reorder within column
        reorderWithin(drag.card.id, to, fromIndex, toIndex)
      } else {
        // Move across columns
        moveCardAcross(drag.card.id, drag.from, to, dropPoint, toIndex)
      }
    }

    window.addEventListener("pointermove", onMoveWin, { passive: true })
    window.addEventListener("pointerup", onUpWin, { passive: true })
    document.body.style.cursor = "grabbing"

    return () => {
      window.removeEventListener("pointermove", onMoveWin)
      window.removeEventListener("pointerup", onUpWin)
      document.body.style.cursor = ""
    }
  }, [drag])

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  // Cleanup drag intent on unmount
  useEffect(() => {
    return () => {
      clearDragIntent()
    }
  }, [])

  const handleProjectSwitch = async (projectId: string) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId) return
    onActiveProjectIdChange(projectId)
    try {
      await setActiveProject(userDoc.activeWorkspaceId, userDoc.uid, projectId)

      // Track project switch
      track.projectSwitched(projectId, userDoc.activeWorkspaceId)
    } catch (error) {
      console.error("Failed to set active project:", error)
    }
  }

  const openCreateModal = () => {
    onProjectModalStateChange({ type: "create" })
  }

  const openEditModal = (project: { id: string; name: string }) => {
    onProjectModalStateChange({ type: "edit", project })
  }

  const openDeleteModal = (project: { id: string; name: string }) => {
    onProjectModalStateChange({ type: "delete", project })
  }

  // Task handlers
  const handleAddTask = (status: TaskStatus) => {
    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }
    setTaskModalStatus(status)
    setSelectedTask(null)
    setTaskModalOpen(true)
  }

  const handleTaskClick = (task: TaskDoc) => {
    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }
    setSelectedTask(task)
    setTaskModalStatus(task.status)
    setTaskModalOpen(true)
  }

  const handleCreateTask = async (data: {
    title: string
    description: string
    descriptionHtml?: string
    descriptionMentions?: MentionData[]
    priority: import("~/utils/db").TaskPriority
    status: TaskStatus
    color: string | null
    subtasks: import("~/utils/db").SubtaskDoc[]
    links: import("~/utils/db").LinkDoc[]
    mailAttachments: import("~/utils/db").MailAttachmentDoc[]
    assets?: import("~/types/comments").FileAttachment[]
    startDate: Date | null
    startTime: string | null
    endDate: Date | null
    endTime: string | null
    assignees: string[]
    tags: string[]
    pendingComments?: PendingComment[]
  }) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId || !activeProjectId) {
      throw new Error("User not authenticated")
    }

    // Auto-assign to creator if no assignees explicitly selected
    const assignees = data.assignees.length > 0 ? data.assignees : [userDoc.uid]

    const taskId = await createTask({
      userId: userDoc.uid,
      title: data.title,
      description: data.description,
      descriptionHtml: data.descriptionHtml,
      descriptionMentions: data.descriptionMentions,
      priority: data.priority,
      status: data.status,
      color: data.color,
      subtasks: data.subtasks,
      links: data.links,
      mailAttachments: data.mailAttachments,
      assets: data.assets,
      startDate: data.startDate,
      startTime: data.startTime,
      endDate: data.endDate,
      endTime: data.endTime,
      assignees: assignees,
      tags: data.tags
    })

    // Save pending comments if any (with notifications)
    if (data.pendingComments && data.pendingComments.length > 0 && taskId) {
      try {
        // Fetch user data for comment creation
        const userDocRef = doc(db, "users", userDoc.uid)
        const userDocSnap = await getDoc(userDocRef)
        const userData = userDocSnap.exists() ? userDocSnap.data() : null
        const displayName = userData?.displayName || userDoc.email || "Unknown"
        const photoURL = userData?.customPhotoURL || userData?.photoURL || ""

        // Save each pending comment with notifications
        for (const comment of data.pendingComments) {
          await createCommentWithNotifications(
            userDoc.activeWorkspaceId,
            activeProjectId,
            taskId,
            {
              content: comment.content,
              mentions: comment.mentions,
              createdBy: userDoc.uid,
              createdByName: displayName,
              createdByPhoto: photoURL
            }
          )
        }
      } catch (error) {
        console.error("Failed to save pending comments:", error)
        // Don't throw - task was already created, just log the error
      }
    }

    // Track task creation
    track.taskCreated({
      taskId: taskId || 'unknown',
      workspaceId: userDoc.activeWorkspaceId,
      projectId: activeProjectId,
      status: data.status,
      priority: data.priority,
      hasAssignees: assignees.length > 0,
      assigneeCount: assignees.length,
      hasSubtasks: data.subtasks.length > 0,
      hasTags: data.tags.length > 0,
      hasDueDate: !!data.endDate,
      fromView: 'team',
      creatorIsAssignee: assignees.includes(userDoc.uid),
      hasMultipleAssignees: assignees.length > 1
    })

    // Send assignment notifications if there are assignees
    if (assignees.length > 0) {
      const assignerName = userDoc.displayName || userDoc.email || "Someone"
      const dueDate = data.endDate
        ? data.endDate.toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : null

      sendAssignmentNotifications({
        assignerName,
        assignerUserId: userDoc.uid,
        taskId,
        taskTitle: data.title,
        taskDescription: data.description,
        projectId: activeProjectId,
        priority: data.priority,
        dueDate,
        notificationType: "assigned",
        recipientUserIds: assignees,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send assignment notifications:", error)
      })
    }

    // Send description mention notifications if there are mentions
    if (data.descriptionMentions && data.descriptionMentions.length > 0) {
      const mentionerName = userDoc.displayName || userDoc.email || "Someone"
      sendDescriptionMentionNotifications({
        mentionerName,
        mentionerUserId: userDoc.uid,
        mentionedUserIds: data.descriptionMentions.map(m => m.userId),
        taskId,
        taskTitle: data.title,
        projectId: activeProjectId,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send description mention notifications:", error)
      })
    }
  }

  const handleUpdateTask = async (taskId: string, data: Partial<{
    title: string
    description: string
    descriptionHtml?: string
    descriptionMentions?: MentionData[]
    priority: import("~/utils/db").TaskPriority
    status: TaskStatus
    color: string | null
    subtasks: import("~/utils/db").SubtaskDoc[]
    links: import("~/utils/db").LinkDoc[]
    mailAttachments: import("~/utils/db").MailAttachmentDoc[]
    startDate: Date | null
    startTime: string | null
    endDate: Date | null
    endTime: string | null
    assignees: string[]
    tags: string[]
  }>) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId || !activeProjectId) {
      throw new Error("Workspace and project required")
    }

    // Get current task to detect changes
    const allTasks = Object.values(tasksByStatus).flat()
    const currentTask = allTasks.find((t) => t.id === taskId)

    if (!currentTask) {
      throw new Error("Task not found")
    }

    const oldAssignees = currentTask.assignees || []
    // Dynamic completion detection: check if moving to a completion state from a non-completion state
    const isCompletingTask = data.status && completionStatusIds.includes(data.status) && !completionStatusIds.includes(currentTask.status)

    // Clean up removed images from description before saving
    if (data.descriptionHtml !== undefined) {
      cleanupRemovedImages(currentTask.descriptionHtml, data.descriptionHtml)
    }

    await updateTask(taskId, data, userDoc.uid)

    const userName = userDoc.displayName || userDoc.email || "Someone"
    const taskTitle = data.title || currentTask.title || "Task"
    const taskDescription = data.description !== undefined ? data.description : currentTask.description
    const priority = data.priority || currentTask.priority

    // 1. Handle task completion notifications
    if (isCompletingTask) {
      sendTaskCompletionNotifications({
        completerName: userName,
        completerUserId: userDoc.uid,
        creatorUserId: currentTask.createdBy,
        assigneeUserIds: data.assignees || currentTask.assignees || [],
        taskId,
        taskTitle,
        taskDescription,
        projectId: activeProjectId,
        priority,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send completion notifications:", error)
      })
    }

    // 2. Handle assignee change notifications
    if (data.assignees !== undefined) {
      const assigneeChanges = detectAssigneeChanges(oldAssignees, data.assignees)

      const endDate = data.endDate !== undefined ? data.endDate : currentTask.endDate
      const dueDate = endDate
        ? (endDate instanceof Date ? endDate : endDate?.toDate()).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : null

      // Notify added assignees
      if (assigneeChanges.added.length > 0) {
        sendAssignmentNotifications({
          assignerName: userName,
          assignerUserId: userDoc.uid,
          taskId,
          taskTitle,
          taskDescription,
          projectId: activeProjectId,
          priority,
          dueDate,
          notificationType: "assigned",
          recipientUserIds: assigneeChanges.added,
          workspaceId: userDoc.activeWorkspaceId,
        }).catch((error) => {
          console.error("Failed to send assignment notifications:", error)
        })
      }

      // Notify removed assignees
      if (assigneeChanges.removed.length > 0) {
        sendAssignmentNotifications({
          assignerName: userName,
          assignerUserId: userDoc.uid,
          taskId,
          taskTitle,
          taskDescription,
          projectId: activeProjectId,
          priority,
          dueDate,
          notificationType: "removed",
          recipientUserIds: assigneeChanges.removed,
          workspaceId: userDoc.activeWorkspaceId,
        }).catch((error) => {
          console.error("Failed to send removal notifications:", error)
        })
      }
    }

    // 3. Handle task update notifications (for other changes)
    // Don't send update notification if:
    // - Only status changed to completion state (completion notification covers this)
    // - Only assignees changed (assignment notifications cover this)
    const taskChanges = detectTaskChanges(currentTask, data)
    const hasNonCompletionChanges = taskChanges.some((change) =>
      change.field !== "status" || (data.status && !completionStatusIds.includes(data.status))
    )
    const hasNonAssigneeChanges = taskChanges.some((change) => change.field !== "assignees")

    // Track task update
    if (taskChanges.length > 0) {
      track.taskUpdated({
        taskId,
        workspaceId: userDoc.activeWorkspaceId,
        projectId: activeProjectId,
        fieldsChanged: taskChanges.map(c => c.field)
      })
    }

    if (taskChanges.length > 0 && hasNonAssigneeChanges && (!isCompletingTask || hasNonCompletionChanges)) {
      const assigneesToNotify = data.assignees !== undefined ? data.assignees : currentTask.assignees || []

      sendTaskUpdateNotifications({
        updaterName: userName,
        updaterUserId: userDoc.uid,
        assigneeUserIds: assigneesToNotify,
        taskId,
        taskTitle,
        projectId: activeProjectId,
        changes: taskChanges,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send update notifications:", error)
      })
    }

    // 4. Handle description mention notifications (only for newly mentioned users)
    if (data.descriptionMentions !== undefined) {
      const newlyMentionedUserIds = detectNewDescriptionMentions(
        currentTask.descriptionMentions,
        data.descriptionMentions
      )

      if (newlyMentionedUserIds.length > 0) {
        sendDescriptionMentionNotifications({
          mentionerName: userName,
          mentionerUserId: userDoc.uid,
          mentionedUserIds: newlyMentionedUserIds,
          taskId,
          taskTitle,
          projectId: activeProjectId,
          workspaceId: userDoc.activeWorkspaceId,
        }).catch((error) => {
          console.error("Failed to send description mention notifications:", error)
        })
      }
    }
  }

  const handleDeleteTaskClick = (task: TaskDoc) => {
    // Check if user has permission to delete
    const isCreator = task.createdBy === userDoc?.uid
    const isAssignee = task.assignees.includes(userDoc?.uid || "")
    const canDelete = isCreator || isAdmin || isAssignee

    if (!canDelete) {
      showToast({
        type: "error",
        message: "Permission denied. Only task creators, assignees, or admins can delete tasks.",
        duration: 4000
      })
      return
    }

    setTaskToDelete(task)
    setDeleteModalOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!taskToDelete || !userDoc?.activeWorkspaceId || !activeProjectId) return

    try {
      // Clean up images from description before deleting task
      if (taskToDelete.descriptionHtml) {
        const imageUrls = extractImageUrlsFromHtml(taskToDelete.descriptionHtml)
        imageUrls.forEach(url => deleteImageFromStorage(url))
      }

      await deleteTask(taskToDelete.id)

      // Track task deletion
      track.taskDeleted({
        taskId: taskToDelete.id,
        workspaceId: userDoc.activeWorkspaceId,
        projectId: activeProjectId
      })

      setDeleteModalOpen(false)
      setTaskToDelete(null)
    } catch (error) {
      console.error("Failed to delete task:", error)
      alert("Failed to delete task. Please try again.")
    }
  }

  const handleToggleComplete = async (task: TaskDoc) => {
    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    // Dynamic toggle: move to/from completion state
    const isCurrentlyComplete = completionStatusIds.includes(task.status)

    let newStatus: TaskStatus
    if (isCurrentlyComplete) {
      // Move to first non-completion state (sorted by order)
      const nonCompletionStatus = statuses
        .filter(s => !s.isCompletionState)
        .sort((a, b) => a.order - b.order)[0]
      newStatus = nonCompletionStatus?.id || statuses[0].id
    } else {
      // Move to first completion state
      const completionStatus = statuses.find(s => s.isCompletionState)
      newStatus = completionStatus?.id || statuses[statuses.length - 1].id
    }

    try {
      await handleUpdateTask(task.id, { status: newStatus })
    } catch (error) {
      console.error("Failed to toggle task completion:", error)
      alert("Failed to update task. Please try again.")
    }
  }

  // Inline quick action handlers
  const handleInlineStatusChange = async (taskId: string, statusId: string) => {
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    const task = allTasks.find(t => t.id === taskId)
    if (!task) return

    const isCompletionState = completionStatusIds.includes(statusId)
    await moveTask(taskId, statusId, task.order ?? 0, isCompletionState)
  }

  const handleInlineAssigneeChange = async (taskId: string, assigneeIds: string[], action: 'add' | 'remove') => {
    if (!userDoc?.uid) return

    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    const task = allTasks.find(t => t.id === taskId)
    if (!task) return

    const newAssignees = action === 'add'
      ? [...new Set([...task.assignees, ...assigneeIds])]
      : task.assignees.filter(id => !assigneeIds.includes(id))

    await updateTask(taskId, { assignees: newAssignees }, userDoc.uid)
  }

  const handleInlineDueDateChange = async (taskId: string, endDate: Date | null) => {
    if (!userDoc?.uid) return

    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    const { Timestamp } = await import("firebase/firestore")
    await updateTask(taskId, {
      endDate: endDate ? Timestamp.fromDate(endDate) : null
    }, userDoc.uid)
  }

  // Bulk action handlers
  const handleBulkStatusChange = async (taskIds: string[], statusId: string) => {
    if (!userDoc?.activeWorkspaceId || !activeProjectId) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    const isCompletionState = completionStatusIds.includes(statusId)

    await Promise.all(
      taskIds.map(taskId => {
        const task = allTasks.find(t => t.id === taskId)
        if (task) return moveTask(taskId, statusId, task.order ?? 0, isCompletionState)
      })
    )

    showToast({ type: "success", message: `Updated ${taskIds.length} task${taskIds.length !== 1 ? 's' : ''}` })
  }

  const handleBulkDelete = async (taskIds: string[]) => {
    if (!userDoc?.activeWorkspaceId || !activeProjectId) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    await Promise.all(taskIds.map(taskId => {
      const task = allTasks.find(t => t.id === taskId)
      // Clean up images from description before deleting
      if (task?.descriptionHtml) {
        const imageUrls = extractImageUrlsFromHtml(task.descriptionHtml)
        imageUrls.forEach(url => deleteImageFromStorage(url))
      }
      return deleteTask(taskId)
    }))

    showToast({ type: "success", message: `Deleted ${taskIds.length} task${taskIds.length !== 1 ? 's' : ''}` })
  }

  const handleBulkPriorityChange = async (taskIds: string[], priority: import("~/utils/db").TaskPriority) => {
    if (!userDoc?.activeWorkspaceId || !activeProjectId || !userDoc?.uid) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    await Promise.all(
      taskIds.map(taskId => updateTask(taskId, { priority }, userDoc.uid))
    )

    showToast({ type: "success", message: `Updated priority for ${taskIds.length} task${taskIds.length !== 1 ? 's' : ''}` })
  }

  const handleBulkAssign = async (taskIds: string[], assigneeIds: string[], action: 'add' | 'remove') => {
    if (!userDoc?.activeWorkspaceId || !activeProjectId || !userDoc?.uid) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    await Promise.all(
      taskIds.map(taskId => {
        const task = allTasks.find(t => t.id === taskId)
        if (!task) return
        const newAssignees = action === 'add'
          ? [...new Set([...task.assignees, ...assigneeIds])]
          : task.assignees.filter(id => !assigneeIds.includes(id))
        return updateTask(taskId, { assignees: newAssignees }, userDoc.uid)
      })
    )

    const actionLabel = action === 'add' ? 'Added assignee to' : 'Removed assignee from'
    showToast({ type: "success", message: `${actionLabel} ${taskIds.length} task${taskIds.length !== 1 ? 's' : ''}` })
  }

  const handleBulkMove = async (taskIds: string[], targetProjectId: string) => {
    // Moving tasks to a different board is more complex - requires copying to new project
    // For now, show a message that this feature is coming soon
    showToast({ type: "info", message: "Moving tasks between boards coming soon!" })
  }

  const handleToggleCompletionState = async (statusId: string) => {
    if (!userDoc?.uid || !activeProjectId || !userDoc?.activeWorkspaceId) return

    try {
      await toggleStatusCompletion(db, userDoc.activeWorkspaceId, activeProjectId, userDoc.uid, statusId)
      showToast({ type: "success", message: "Completion state updated" })
    } catch (error: any) {
      console.error("Failed to toggle completion:", error)
      showToast({ type: "error", message: error.message || "Failed to update completion state" })
    }
  }

  const handleAddColumn = async (label: string, isCompletionState: boolean) => {
    if (!userDoc?.uid || !activeProjectId || !userDoc?.activeWorkspaceId) {
      throw new Error("Authentication required")
    }

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    try {
      const newStatusId = await addProjectStatus(
        db,
        userDoc.activeWorkspaceId,
        activeProjectId,
        userDoc.uid,
        label,
        isCompletionState
      )
      showToast({ type: "success", message: `Column "${label}" added` })
      return newStatusId
    } catch (error: any) {
      console.error("Failed to add column:", error)
      throw error
    }
  }

  const handleDeleteColumnClick = (statusId: TaskStatus) => {
    const statusToDelete = statuses.find(s => s.id === statusId)
    if (!statusToDelete) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    setColumnToDelete(statusToDelete)
    setDeleteColumnModalOpen(true)
  }

  const handleDeleteColumn = async (migrateToStatusId: TaskStatus, deleteAllTasks: boolean) => {
    if (!userDoc?.uid || !activeProjectId || !userDoc?.activeWorkspaceId || !columnToDelete) {
      throw new Error("Required information missing")
    }

    try {
      await deleteProjectStatus(
        db,
        userDoc.activeWorkspaceId,
        activeProjectId,
        userDoc.uid,
        columnToDelete.id,
        migrateToStatusId,
        deleteAllTasks
      )
      showToast({ type: "success", message: `Column "${columnToDelete.label}" deleted` })
      setDeleteColumnModalOpen(false)
      setColumnToDelete(null)
    } catch (error: any) {
      console.error("Failed to delete column:", error)
      throw error
    }
  }

  // Move card across columns
  const moveCardAcross = async (
    cardId: string,
    from: TaskStatus,
    to: TaskStatus,
    dropPoint: { x: number; y: number },
    toIndex: number
  ) => {
    if (!userDoc?.activeWorkspaceId || !activeProjectId) return

    try {
      // Find task and calculate order
      const allTasks = Object.values(tasksByStatus).flat()
      const movedTask = allTasks.find((t) => t.id === cardId)
      if (!movedTask) return

      const targetTasks = tasksByStatus[to] || []
      let newOrder = 0

      if (targetTasks.length === 0) {
        newOrder = 0
      } else if (toIndex === 0) {
        newOrder = (targetTasks[0]?.order || 1000) - 1000
      } else if (toIndex >= targetTasks.length) {
        newOrder = (targetTasks[targetTasks.length - 1]?.order || 0) + 1000
      } else {
        const prevOrder = targetTasks[toIndex - 1]?.order || 0
        const nextOrder = targetTasks[toIndex]?.order || prevOrder + 2000
        newOrder = Math.floor((prevOrder + nextOrder) / 2)
      }

      // Dynamic completion detection
      const isCompletingTask = completionStatusIds.includes(to) && !completionStatusIds.includes(from)
      const isTargetCompletionState = completionStatusIds.includes(to)

      const { remindersDeleted } = await moveTask(cardId, to, newOrder, isTargetCompletionState)

      // Track status change
      track.taskStatusChanged({
        taskId: cardId,
        workspaceId: userDoc.activeWorkspaceId,
        projectId: activeProjectId,
        fromStatus: from,
        toStatus: to,
        viaMethod: 'drag'
      })

      // Track task completion if completing
      if (isCompletingTask) {
        const timeToCompleteMs = Date.now() - movedTask.createdAt.toMillis()
        track.taskCompleted({
          taskId: cardId,
          workspaceId: userDoc.activeWorkspaceId,
          projectId: activeProjectId,
          timeToCompleteMs,
          fromView: 'team'
        })
      }

      // Trigger completion UI
      if (isCompletingTask) {
        addBurst(dropPoint.x, dropPoint.y)
        setToast({
          id: cardId,
          title: movedTask.title,
          from,
          to,
          remindersDeleted
        })
      }

      // Send notifications
      if (isCompletingTask && userDoc?.uid && userDoc?.activeWorkspaceId) {
        const userName = userDoc.displayName || userDoc.email || "Someone"

        sendTaskCompletionNotifications({
          completerName: userName,
          completerUserId: userDoc.uid,
          creatorUserId: movedTask.createdBy,
          assigneeUserIds: movedTask.assignees || [],
          taskId: cardId,
          taskTitle: movedTask.title,
          taskDescription: movedTask.description,
          projectId: activeProjectId,
          priority: movedTask.priority,
          workspaceId: userDoc.activeWorkspaceId,
        }).catch((error) => {
          console.error("Failed to send completion notifications:", error)
        })
      }
    } catch (error) {
      console.error("Failed to move task:", error)
    }
  }

  // Reorder within column
  const reorderWithin = async (
    cardId: string,
    status: TaskStatus,
    fromIndex: number,
    toIndex: number
  ) => {
    if (fromIndex === toIndex) return
    if (!userDoc?.activeWorkspaceId || !activeProjectId) return

    try {
      const columnTasks = tasksByStatus[status]

      // Create post-removal array (exclude the dragged card)
      const withoutCard = columnTasks.filter((t) => t.id !== cardId)

      // Insert at toIndex directly (no adjustment needed)
      // toIndex is already correct from the midpoint algorithm
      const insertAt = Math.max(0, Math.min(toIndex, withoutCard.length))

      let newOrder = 0

      if (withoutCard.length === 0) {
        // Empty column
        newOrder = 0
      } else if (insertAt === 0) {
        // Insert at top
        newOrder = (withoutCard[0]?.order || 1000) - 1000
      } else if (insertAt >= withoutCard.length) {
        // Insert at bottom
        newOrder = (withoutCard[withoutCard.length - 1]?.order || 0) + 1000
      } else {
        // Insert between two cards
        const prevOrder = withoutCard[insertAt - 1]?.order || 0
        const nextOrder = withoutCard[insertAt]?.order || prevOrder + 2000
        newOrder = Math.floor((prevOrder + nextOrder) / 2)
      }

      const isCompletionState = completionStatusIds.includes(status)
      await moveTask(cardId, status, newOrder, isCompletionState)
    } catch (error) {
      console.error("Failed to reorder task:", error)
    }
  }

  // Undo completion
  const undoCompletion = () => {
    if (!toast) return

    const { id, from } = toast
    const allTasks = Object.values(tasksByStatus).flat()
    const task = allTasks.find((t) => t.id === id)

    if (task && userDoc?.activeWorkspaceId && activeProjectId) {
      // Move back to original column at top
      const fromTasks = tasksByStatus[from]
      const newOrder = fromTasks.length > 0 ? (fromTasks[0]?.order || 1000) - 1000 : 0
      const isFromCompletionState = completionStatusIds.includes(from)

      moveTask(id, from, newOrder, isFromCompletionState).catch((error) => {
        console.error("Failed to undo:", error)
      })
    }

    setToast(null)
  }

  // Column reordering helpers
  const calculateNewStatusOrder = (
    statuses: StatusDefinition[],
    fromId: string,
    toId: string
  ): string[] => {
    if (fromId === toId) return statuses.map(s => s.id)

    const sorted = [...statuses].sort((a, b) => a.order - b.order)
    const fromIndex = sorted.findIndex(s => s.id === fromId)
    const toIndex = sorted.findIndex(s => s.id === toId)

    if (fromIndex === -1 || toIndex === -1) return sorted.map(s => s.id)

    const [moved] = sorted.splice(fromIndex, 1)
    sorted.splice(toIndex, 0, moved)

    return sorted.map(s => s.id)
  }

  // Column drag event handlers
  const handleColumnDragStart = (event: React.DragEvent, statusId: string) => {
    event.dataTransfer.effectAllowed = "move"
    event.dataTransfer.setData("text/plain", statusId)
    setDraggedStatusId(statusId)
  }

  const handleColumnDragOver = (event: React.DragEvent, statusId: string) => {
    event.preventDefault()
    if (!draggedStatusId || draggedStatusId === statusId) return
    setDragOverStatusId(statusId)
  }

  const handleColumnDrop = async (event: React.DragEvent, statusId: string) => {
    event.preventDefault()
    const fromId = draggedStatusId || event.dataTransfer.getData("text/plain")

    if (!fromId || fromId === statusId) {
      resetColumnDrag()
      return
    }

    // Calculate new order and call existing reorderProjectStatuses
    const newOrder = calculateNewStatusOrder(statuses, fromId, statusId)

    try {
      if (!userDoc?.activeWorkspaceId || !activeProject) {
        throw new Error("Missing workspace or project")
      }

      await reorderProjectStatuses(
        db,
        userDoc.activeWorkspaceId,
        activeProject.id,
        userDoc.uid,
        newOrder
      )

      showToast({
        type: "success",
        message: "Columns reordered successfully"
      })
    } catch (error) {
      console.error("Failed to reorder columns:", error)
      showToast({
        type: "error",
        message: "Failed to reorder columns"
      })
    }

    resetColumnDrag()
  }

  const handleColumnDragLeave = (event: React.DragEvent, statusId: string) => {
    event.preventDefault()
    if (dragOverStatusId === statusId) {
      setDragOverStatusId(null)
    }
  }

  const resetColumnDrag = () => {
    setDraggedStatusId(null)
    setDragOverStatusId(null)
  }

  return (
    <>
      {/* Task Creation/Edit Drawer - Always rendered */}
      <CreateTaskDrawer
        open={taskModalOpen}
        status={taskModalStatus}
        task={selectedTask}
        defaultProjectId={activeProjectId}
        projectName={activeProject?.name}
        statuses={statuses}
        availableTags={availableTags}
        onClose={() => {
          setTaskModalOpen(false)
          setSelectedTask(null)
        }}
        onCreate={handleCreateTask}
        onUpdate={handleUpdateTask}
      />

      {/* Delete Task Confirmation Dialog - Always rendered */}
      <ConfirmDialog
        open={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setTaskToDelete(null)
        }}
        onConfirm={handleConfirmDelete}
        title="Delete task"
        entityName={taskToDelete?.title}
        description="Are you sure you want to delete this task? This action can't be undone."
        confirmText="Delete"
      />

      {/* Add Column Modal */}
      <AddColumnModal
        isOpen={addColumnModalOpen}
        onClose={() => setAddColumnModalOpen(false)}
        onAdd={handleAddColumn}
      />

      {/* Delete Column Modal */}
      <DeleteColumnModal
        isOpen={deleteColumnModalOpen}
        onClose={() => {
          setDeleteColumnModalOpen(false)
          setColumnToDelete(null)
        }}
        onConfirm={handleDeleteColumn}
        columnToDelete={columnToDelete}
        availableColumns={statuses.filter(s => s.id !== columnToDelete?.id)}
        taskCount={columnToDelete ? (filteredTasksByStatus[columnToDelete.id]?.length || 0) : 0}
      />

      {/* Conditional Content Rendering */}
      {loading ? (
        <main className="flex-1 overflow-hidden flex items-center justify-center">
          <div className="text-slate-500">Loading boards...</div>
        </main>
      ) : projects.length === 0 ? (
        <main className="flex-1 overflow-hidden flex items-center justify-center bg-slate-50">
          <div className="text-center max-w-md px-6">
            {/* Icon */}
            <div className="mx-auto w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
            </div>

            {/* Heading */}
            <h2 className="text-xl font-semibold text-slate-900 mb-2">No boards yet</h2>

            {/* Description */}
            <p className="text-sm text-slate-600 mb-6">
              Get started by creating your first board. Boards help you organize and manage your tasks efficiently.
            </p>

            {/* Create Project Button */}
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-all duration-[var(--motion-d1)]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Board
            </button>
          </div>
        </main>
      ) : (
        <main className="flex-1 overflow-hidden">
          {/* Project Content */}
          <div className="p-6 overflow-y-auto h-full">
        {tasksLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-slate-500">Loading tasks...</div>
          </div>
        ) : layoutMode === "list" ? (
          /* List View */
          <>
            <BoardListView
              tasks={filteredTasks}
              statuses={statuses}
              projectId={activeProjectId || ""}
              workspaceId={userDoc?.activeWorkspaceId || ""}
              onTaskClick={handleTaskClick}
              onDeleteTask={handleDeleteTaskClick}
              completionStatusIds={completionStatusIds}
              highlightedTaskId={highlightedTaskId}
              inReadOnlyMode={inReadOnlyMode}
              onTriggerReadOnlyModal={onTriggerReadOnlyModal}
              availableTags={availableTags}
              onBulkStatusChange={handleBulkStatusChange}
              onBulkDelete={handleBulkDelete}
              onBulkPriorityChange={handleBulkPriorityChange}
              onBulkAssign={handleBulkAssign}
              onBulkMove={handleBulkMove}
              projects={projects.map(p => ({ id: p.id, name: p.name }))}
              members={members}
              onToggleComplete={handleToggleComplete}
              onStatusChange={handleInlineStatusChange}
              onAssigneeChange={handleInlineAssigneeChange}
              onDueDateChange={handleInlineDueDateChange}
            />
            {/* Completion bursts */}
            {bursts.map((b) => (
              <CompletionBurst key={b.id} x={b.x} y={b.y} />
            ))}
            {/* Completion toast */}
            {toast && <CompletionToast taskTitle={toast.title} onUndo={undoCompletion} remindersDeleted={toast.remindersDeleted} />}
          </>
        ) : (
          /* Grid/Kanban View */
          <div className="relative mb-[50px]">
            {/* Horizontal scrollable container for columns */}
            <div className="flex gap-6 select-none overflow-x-auto pb-2">
              {statuses.sort((a, b) => a.order - b.order).map((status) => {
                const isDragging = draggedStatusId === status.id
                const isDragOver = dragOverStatusId === status.id && !isDragging
                const canReorder = isAdmin

                return (
                  <div
                    key={status.id}
                    className="relative flex-shrink-0"
                    draggable={canReorder}
                    onDragStart={(e) => canReorder && handleColumnDragStart(e, status.id)}
                    onDragOver={(e) => handleColumnDragOver(e, status.id)}
                    onDrop={(e) => handleColumnDrop(e, status.id)}
                    onDragLeave={(e) => handleColumnDragLeave(e, status.id)}
                    onDragEnd={resetColumnDrag}
                  >

                    <KanbanColumn
                      title={status.label}
                      status={status.id}
                      tasks={filteredTasksByStatus[status.id] || []}
                      projectId={activeProjectId || ""}
                      workspaceId={userDoc?.activeWorkspaceId || ""}
                      isCompletionState={status.isCompletionState}
                      isAdmin={isAdmin}
                      canReorder={canReorder}
                      isDragging={isDragging}
                      onAddTask={handleAddTask}
                      onTaskClick={handleTaskClick}
                      onDeleteTask={handleDeleteTaskClick}
                      onToggleComplete={handleToggleComplete}
                      onUpdateColumnName={handleUpdateColumnName}
                      onToggleCompletion={handleToggleCompletionState}
                      onDeleteColumn={handleDeleteColumnClick}
                      colRef={(el) => (colRefs.current[status.id] = el)}
                      setCardRef={setCardRef}
                      drag={drag}
                      onStartDrag={startDrag}
                      highlightedTaskId={highlightedTaskId}
                      completionStatusIds={completionStatusIds}
                      inReadOnlyMode={inReadOnlyMode}
                      onTriggerReadOnlyModal={onTriggerReadOnlyModal}
                    />
                  </div>
                )
              })}

              {/* Add Column Button (Admin Only) */}
              {isAdmin && (
                <button
                  onClick={() => setAddColumnModalOpen(true)}
                  className="flex-shrink-0 w-[280px] h-[400px] rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 hover:border-slate-400 transition-all duration-d2 ease-standard flex flex-col items-center justify-center gap-2 text-slate-600 hover:text-slate-800 group"
                  aria-label="Add column"
                >
                  <svg className="w-8 h-8 text-slate-400 group-hover:text-slate-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span className="text-sm font-medium">Add Column</span>
                </button>
              )}
            </div>

            {/* Drag ghost */}
            {drag && (
              <div
                style={{
                  position: "fixed",
                  left: drag.x - drag.dx,
                  top: drag.y - drag.dy,
                  width: drag.w,
                  pointerEvents: "none",
                  zIndex: 50,
                  transform: "translateZ(0) scale(1.01)"
                }}
                className="shadow-[0_10px_24px_rgba(0,0,0,0.10)] rounded-2xl"
              >
                <TaskCard
                  task={drag.card}
                  onClick={() => {}}
                  onDelete={() => {}}
                  isComplete={completionStatusIds.includes(drag.card.status)}
                />
              </div>
            )}

            {/* Completion bursts */}
            {bursts.map((b) => (
              <CompletionBurst key={b.id} x={b.x} y={b.y} />
            ))}

            {/* Completion toast */}
            {toast && <CompletionToast taskTitle={toast.title} onUndo={undoCompletion} remindersDeleted={toast.remindersDeleted} />}
          </div>
        )}
          </div>
        </main>
      )}
    </>
  )
}