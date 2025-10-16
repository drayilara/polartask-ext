import { useEffect, useState, useMemo, useRef } from "react"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import { useUser } from "~/hooks/useUser"
import { useProjects } from "~/hooks/useProjects"
import { useTasks } from "~/hooks/useTasks"
import {
  sendAssignmentNotifications,
  sendTaskCompletionNotifications,
  sendTaskUpdateNotifications,
  detectAssigneeChanges,
  detectTaskChanges
} from "~/utils/taskNotifications"
import { track } from "~/utils/analytics"
import Modal from "./Modal"
import KanbanColumn from "./KanbanColumn"
import CreateTaskModal from "./CreateTaskModal"
import TaskCard from "./TaskCard"
import ConfirmDialog from "./ConfirmDialog"
import CompletionBurst from "./CompletionBurst"
import CompletionToast from "./CompletionToast"
import type { TaskStatus, TaskDoc } from "~/utils/db"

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
  onAvailableTagsChange: (tags: string[]) => void
  activeProjectId: string | null
  onActiveProjectIdChange: (id: string | null) => void
  projectModalState: { type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }
  onProjectModalStateChange: (state: { type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }) => void
}

export default function DashProjects({
  filterControls,
  onTaskCountsChange,
  onAvailableTagsChange,
  activeProjectId,
  onActiveProjectIdChange,
  projectModalState,
  onProjectModalStateChange
}: DashProjectsProps) {
  const { userDoc } = useUser()
  const {
    projects,
    loading,
    createProject,
    setActiveProject,
    updateProject,
    deleteProject
  } = useProjects(userDoc?.activeWorkspaceId)

  // Project modal local state (name input)
  const [projectName, setProjectName] = useState("")

  // Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [taskModalStatus, setTaskModalStatus] = useState<TaskStatus>("not_started")
  const [selectedTask, setSelectedTask] = useState<TaskDoc | null>(null)

  // Delete confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [taskToDelete, setTaskToDelete] = useState<TaskDoc | null>(null)

  // Fetch tasks for active project
  const { tasksByStatus, createTask, updateTask, deleteTask, moveTask, loading: tasksLoading } = useTasks(
    userDoc?.activeWorkspaceId,
    activeProjectId
  )

  // Apply filters to tasks
  const { filteredTasksByStatus, allTasks, filteredTasks } = useMemo(() => {
    const allTasks = [...tasksByStatus.not_started, ...tasksByStatus.in_progress, ...tasksByStatus.done]
    const filtered = filterControls.applyFilters(allTasks, userDoc?.uid)

    // Group back into status buckets
    return {
      filteredTasksByStatus: {
        not_started: filtered.filter((t) => t.status === "not_started"),
        in_progress: filtered.filter((t) => t.status === "in_progress"),
        done: filtered.filter((t) => t.status === "done")
      },
      allTasks,
      filteredTasks: filtered
    }
  }, [tasksByStatus, filterControls, userDoc?.uid])

  // Update counts and tags in separate effect to avoid infinite loop
  useEffect(() => {
    onTaskCountsChange({ total: allTasks.length, filtered: filteredTasks.length })

    // Collect all unique tags
    const tags = new Set<string>()
    allTasks.forEach((task) => {
      task.tags.forEach((tag) => tags.add(tag))
    })
    onAvailableTagsChange(Array.from(tags).sort())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTasks.length, filteredTasks.length])

  // Custom drag and drop state
  const [drag, setDrag] = useState<DragState | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [bursts, setBursts] = useState<BurstState[]>([])

  // Refs for drag and drop
  const colRefs = useRef<Record<TaskStatus, HTMLDivElement | null>>({} as any)
  const cardRefs = useRef<Record<TaskStatus, Record<string, HTMLDivElement>>>({
    not_started: {},
    in_progress: {},
    done: {}
  })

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

  // Sync activeProjectId with userDoc on mount and when it changes
  useEffect(() => {
    if (userDoc?.activeProjectId) {
      onActiveProjectIdChange(userDoc.activeProjectId)
    } else if (projects.length > 0 && !activeProjectId) {
      // Fallback to first project if no active project
      onActiveProjectIdChange(projects[0].id)
    }
  }, [userDoc?.activeProjectId, projects, activeProjectId, onActiveProjectIdChange])

  const handleProjectSwitch = async (projectId: string) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId) return
    onActiveProjectIdChange(projectId)
    try {
      await setActiveProject(userDoc.uid, projectId)

      // Track project switch
      track.projectSwitched(projectId, userDoc.activeWorkspaceId)
    } catch (error) {
      console.error("Failed to set active project:", error)
    }
  }

  const openCreateModal = () => {
    setProjectName("")
    onProjectModalStateChange({ type: "create" })
  }

  const openEditModal = (project: { id: string; name: string }) => {
    setProjectName(project.name)
    onProjectModalStateChange({ type: "edit", project })
  }

  const openDeleteModal = (project: { id: string; name: string }) => {
    onProjectModalStateChange({ type: "delete", project })
  }

  const closeModal = () => {
    onProjectModalStateChange({ type: null })
    setProjectName("")
  }

  const handleCreateProject = async () => {
    if (!projectName?.trim() || !userDoc?.activeWorkspaceId || !userDoc?.uid) {
      return
    }

    try {
      const newProjectId = await createProject(
        userDoc.activeWorkspaceId,
        userDoc.uid,
        projectName.trim()
      )
      onActiveProjectIdChange(newProjectId)

      // Track project creation
      track.projectCreated(newProjectId, userDoc.activeWorkspaceId)

      closeModal()
    } catch (error) {
      console.error("Failed to create project:", error)
      alert("Failed to create project. Please try again.")
    }
  }

  const handleUpdateProject = async () => {
    if (
      !projectName?.trim() ||
      !projectModalState.project ||
      !userDoc?.activeWorkspaceId
    ) {
      return
    }

    try {
      await updateProject(userDoc.activeWorkspaceId, projectModalState.project.id, {
        name: projectName.trim()
      })

      // Track project update
      track.projectUpdated(projectModalState.project.id, userDoc.activeWorkspaceId)

      closeModal()
    } catch (error) {
      console.error("Failed to update project:", error)
      alert("Failed to update project. Please try again.")
    }
  }

  const handleDeleteProject = async () => {
    if (!projectModalState.project || !userDoc?.activeWorkspaceId) {
      return
    }

    try {
      await deleteProject(userDoc.activeWorkspaceId, projectModalState.project.id)

      // Track project deletion
      track.projectDeleted(projectModalState.project.id, userDoc.activeWorkspaceId)

      // If deleting the active project, switch to another one or clear if it's the last project
      if (activeProjectId === projectModalState.project.id) {
        if (projects.length > 1) {
          // Switch to another project
          const nextProject = projects.find((p) => p.id !== projectModalState.project.id)
          if (nextProject && userDoc?.uid) {
            await setActiveProject(userDoc.uid, nextProject.id)
            onActiveProjectIdChange(nextProject.id)
          }
        } else {
          // This was the last project, clear activeProjectId
          onActiveProjectIdChange(null)
          if (userDoc?.uid) {
            await setActiveProject(userDoc.uid, "")
          }
        }
      }

      closeModal()
    } catch (error) {
      console.error("Failed to delete project:", error)
      alert("Failed to delete project. Please try again.")
    }
  }

  // Task handlers
  const handleAddTask = (status: TaskStatus) => {
    setTaskModalStatus(status)
    setSelectedTask(null)
    setTaskModalOpen(true)
  }

  const handleTaskClick = (task: TaskDoc) => {
    setSelectedTask(task)
    setTaskModalStatus(task.status)
    setTaskModalOpen(true)
  }

  const handleCreateTask = async (data: {
    title: string
    description: string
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
  }) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId || !activeProjectId) {
      throw new Error("User not authenticated")
    }

    const taskId = await createTask({
      userId: userDoc.uid,
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: data.status,
      color: data.color,
      subtasks: data.subtasks,
      links: data.links,
      mailAttachments: data.mailAttachments,
      startDate: data.startDate,
      startTime: data.startTime,
      endDate: data.endDate,
      endTime: data.endTime,
      assignees: data.assignees,
      tags: data.tags
    })

    // Track task creation
    track.taskCreated({
      taskId: taskId || 'unknown',
      workspaceId: userDoc.activeWorkspaceId,
      projectId: activeProjectId,
      status: data.status,
      priority: data.priority,
      hasAssignees: data.assignees.length > 0,
      assigneeCount: data.assignees.length,
      hasSubtasks: data.subtasks.length > 0,
      hasTags: data.tags.length > 0,
      hasDueDate: !!data.endDate,
      fromView: 'team',
      creatorIsAssignee: data.assignees.includes(userDoc.uid),
      hasMultipleAssignees: data.assignees.length > 1
    })

    // Send assignment notifications if there are assignees
    if (data.assignees.length > 0) {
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
        taskTitle: data.title,
        taskDescription: data.description,
        priority: data.priority,
        dueDate,
        notificationType: "assigned",
        recipientUserIds: data.assignees,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send assignment notifications:", error)
      })
    }
  }

  const handleUpdateTask = async (taskId: string, data: Partial<{
    title: string
    description: string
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
    const allTasks = [...tasksByStatus.not_started, ...tasksByStatus.in_progress, ...tasksByStatus.done]
    const currentTask = allTasks.find((t) => t.id === taskId)

    if (!currentTask) {
      throw new Error("Task not found")
    }

    const oldAssignees = currentTask.assignees || []
    const isCompletingTask = data.status === "done" && currentTask.status !== "done"

    await updateTask(taskId, data)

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
        taskTitle,
        taskDescription,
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
          taskTitle,
          taskDescription,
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
          taskTitle,
          taskDescription,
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
    // - Only status changed to "done" (completion notification covers this)
    // - Only assignees changed (assignment notifications cover this)
    const taskChanges = detectTaskChanges(currentTask, data)
    const hasNonCompletionChanges = taskChanges.some((change) =>
      change.field !== "status" || data.status !== "done"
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
        taskTitle,
        changes: taskChanges,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send update notifications:", error)
      })
    }
  }

  const handleDeleteTaskClick = (task: TaskDoc) => {
    setTaskToDelete(task)
    setDeleteModalOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!taskToDelete || !userDoc?.activeWorkspaceId || !activeProjectId) return

    try {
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
    const newStatus: TaskStatus = task.status === "done" ? "in_progress" : "done"
    try {
      await handleUpdateTask(task.id, { status: newStatus })
    } catch (error) {
      console.error("Failed to toggle task completion:", error)
      alert("Failed to update task. Please try again.")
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
      const allTasks = [...tasksByStatus.not_started, ...tasksByStatus.in_progress, ...tasksByStatus.done]
      const movedTask = allTasks.find((t) => t.id === cardId)
      if (!movedTask) return

      const targetTasks = tasksByStatus[to]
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

      const isCompletingTask = to === "done" && from !== "done"

      await moveTask(cardId, to, newOrder)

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
          to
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
          taskTitle: movedTask.title,
          taskDescription: movedTask.description,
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

      await moveTask(cardId, status, newOrder)
    } catch (error) {
      console.error("Failed to reorder task:", error)
    }
  }

  // Undo completion
  const undoCompletion = () => {
    if (!toast) return

    const { id, from } = toast
    const allTasks = [...tasksByStatus.not_started, ...tasksByStatus.in_progress, ...tasksByStatus.done]
    const task = allTasks.find((t) => t.id === id)

    if (task && userDoc?.activeWorkspaceId && activeProjectId) {
      // Move back to original column at top
      const fromTasks = tasksByStatus[from]
      const newOrder = fromTasks.length > 0 ? (fromTasks[0]?.order || 1000) - 1000 : 0

      moveTask(id, from, newOrder).catch((error) => {
        console.error("Failed to undo:", error)
      })
    }

    setToast(null)
  }

  return (
    <>
      {/* Create/Edit Project Modal - Always rendered */}
      {(projectModalState.type === "create" || projectModalState.type === "edit") && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={projectModalState.type === "create" ? "Create Project" : "Edit Project"}
        >
          {/* Backdrop */}
          <div
            onClick={closeModal}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
          />

          {/* Modal Panel */}
          <div className="absolute inset-0 grid place-items-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
              {/* Header */}
              <div className="p-5 pb-4 flex items-start justify-between border-b border-slate-200">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-slate-900">
                    {projectModalState.type === "create" ? "Create Project" : "Edit Project"}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {projectModalState.type === "create"
                      ? "Create a new project to organize your tasks"
                      : "Update your project name"}
                  </p>
                </div>
                <button
                  className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
                  aria-label="Close"
                  onClick={closeModal}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="px-5 py-4">
                <label htmlFor="project-name" className="text-sm font-medium text-slate-900">
                  Project Name <span className="text-rose-500">*</span>
                </label>
                <div className="mt-2">
                  <input
                    id="project-name"
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="Enter project name"
                    maxLength={60}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-[120ms]"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && projectName.trim()) {
                        projectModalState.type === "create"
                          ? handleCreateProject()
                          : handleUpdateProject()
                      }
                      if (e.key === "Escape") {
                        closeModal()
                      }
                    }}
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="p-5 pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  onClick={closeModal}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
                >
                  Cancel
                </button>
                <button
                  onClick={
                    projectModalState.type === "create"
                      ? handleCreateProject
                      : handleUpdateProject
                  }
                  disabled={!projectName.trim()}
                  className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                    projectName.trim()
                      ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                      : "bg-slate-200 text-slate-500 cursor-not-allowed"
                  }`}
                >
                  {projectModalState.type === "create" ? "Create Project" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog - Always rendered */}
      <ConfirmDialog
        open={projectModalState.type === "delete"}
        onClose={closeModal}
        onConfirm={handleDeleteProject}
        title="Delete project"
        entityName={projectModalState.project?.name}
        description="All tasks in this project will also be deleted. This action can't be undone."
        confirmText="Delete"
      />

      {/* Task Creation/Edit Modal - Always rendered */}
      <CreateTaskModal
        open={taskModalOpen}
        status={taskModalStatus}
        task={selectedTask}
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

      {/* Conditional Content Rendering */}
      {loading ? (
        <main className="flex-1 overflow-hidden flex items-center justify-center">
          <div className="text-slate-500">Loading projects...</div>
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
            <h2 className="text-xl font-semibold text-slate-900 mb-2">No projects yet</h2>

            {/* Description */}
            <p className="text-sm text-slate-600 mb-6">
              Get started by creating your first project. Projects help you organize and manage your tasks efficiently.
            </p>

            {/* Create Project Button */}
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-all duration-[var(--motion-d1)]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Project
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
        ) : (
          <div className="relative mb-[50px]">
            <div className="grid grid-cols-3 gap-6 select-none">
              <KanbanColumn
                title="Not Started"
                status="not_started"
                tasks={filteredTasksByStatus.not_started}
                onAddTask={handleAddTask}
                onTaskClick={handleTaskClick}
                onDeleteTask={handleDeleteTaskClick}
                onToggleComplete={handleToggleComplete}
                colRef={(el) => (colRefs.current.not_started = el)}
                setCardRef={setCardRef}
                drag={drag}
                onStartDrag={startDrag}
              />
              <KanbanColumn
                title="In Progress"
                status="in_progress"
                tasks={filteredTasksByStatus.in_progress}
                onAddTask={handleAddTask}
                onTaskClick={handleTaskClick}
                onDeleteTask={handleDeleteTaskClick}
                onToggleComplete={handleToggleComplete}
                colRef={(el) => (colRefs.current.in_progress = el)}
                setCardRef={setCardRef}
                drag={drag}
                onStartDrag={startDrag}
              />
              <KanbanColumn
                title="Done"
                status="done"
                tasks={filteredTasksByStatus.done}
                onAddTask={handleAddTask}
                onTaskClick={handleTaskClick}
                onDeleteTask={handleDeleteTaskClick}
                onToggleComplete={handleToggleComplete}
                colRef={(el) => (colRefs.current.done = el)}
                setCardRef={setCardRef}
                drag={drag}
                onStartDrag={startDrag}
              />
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
                />
              </div>
            )}

            {/* Completion bursts */}
            {bursts.map((b) => (
              <CompletionBurst key={b.id} x={b.x} y={b.y} />
            ))}

            {/* Completion toast */}
            {toast && <CompletionToast taskTitle={toast.title} onUndo={undoCompletion} />}
          </div>
        )}
          </div>
        </main>
      )}
    </>
  )
}