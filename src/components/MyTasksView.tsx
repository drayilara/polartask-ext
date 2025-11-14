// MyTasksView.tsx - V2 List Layout
import { useState, useMemo, useEffect, useCallback } from "react"
import { useUser } from "~/hooks/useUser"
import { useMyTasks } from "~/hooks/useMyTasks"
import { useProjects } from "~/hooks/useProjects"
import { useTasks } from "~/hooks/useTasks"
import { useToast } from "~/hooks/useToast"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import TaskCard from "./TaskCard"
import CreateTaskDrawer from "./CreateTaskDrawer"
import ConfirmDialog from "./ConfirmDialog"
import type { TaskDoc, TaskStatus } from "~/utils/db"
import {
  sendAssignmentNotifications,
  sendTaskCompletionNotifications,
  sendTaskUpdateNotifications,
  detectAssigneeChanges,
  detectTaskChanges
} from "~/utils/taskNotifications"
import { track } from "~/utils/analytics"
import { updateTask as updateTaskDb, createTask as createTaskDb, DEFAULT_STATUSES, type StatusDefinition } from "~/utils/db"
import { db } from "~/utils/firebase"

type SectionKey = "all" | "overdue" | "today" | "upcoming" | "later" | "noDate"

/**
 * Determines the intelligent default tab based on task counts.
 * Priority: Today > Overdue > Upcoming > All
 */
function getIntelligentDefaultTab(sectionCounts: Record<SectionKey, number>): SectionKey {
  // 1. Try "Today" first
  if (sectionCounts.today > 0) return "today"

  // 2. Else try "Overdue"
  if (sectionCounts.overdue > 0) return "overdue"

  // 3. Else try "Upcoming"
  if (sectionCounts.upcoming > 0) return "upcoming"

  // 4. Else default to "All"
  return "all"
}

type DateSection = {
  key: SectionKey
  title: string
  emptyMessage: string
  color: string
}

const sectionConfig: Record<SectionKey, { title: string; emptyMessage: string; color: string }> = {
  all: {
    title: "All",
    emptyMessage: "No tasks assigned to you",
    color: "text-slate-700"
  },
  overdue: {
    title: "Overdue",
    emptyMessage: "No overdue tasks",
    color: "text-rose-600"
  },
  today: {
    title: "Today",
    emptyMessage: "No tasks due today",
    color: "text-slate-700"
  },
  upcoming: {
    title: "Upcoming",
    emptyMessage: "No upcoming tasks",
    color: "text-indigo-700"
  },
  later: {
    title: "Later",
    emptyMessage: "No tasks scheduled for later",
    color: "text-amber-600"
  },
  noDate: {
    title: "No Due Date",
    emptyMessage: "No tasks without due dates",
    color: "text-slate-600"
  }
}

type MyTasksViewProps = {
  filterControls: UseTaskFiltersReturn
  onTaskCountsChange: (counts: { total: number; filtered: number }) => void
  projectModalState: { type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }
  onProjectModalStateChange: (state: { type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }) => void
  lastCreatedProjectId: string | null
  highlightedTaskId: string | null
  statuses: StatusDefinition[]
  availableTags: string[]
}

export default function MyTasksView({
  filterControls,
  onTaskCountsChange,
  projectModalState,
  onProjectModalStateChange,
  lastCreatedProjectId,
  highlightedTaskId,
  statuses,
  availableTags
}: MyTasksViewProps) {
  const { userDoc } = useUser()
  const { showToast } = useToast()
  const { role: currentUserRole } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid)
  const isAdmin = currentUserRole === "owner" || currentUserRole === "admin"

  const { tasksByDate, loading, error } = useMyTasks(
    userDoc?.activeWorkspaceId,
    userDoc?.uid
  )
  const { projects } = useProjects(userDoc?.activeWorkspaceId)

  // Helper: Check if a task is complete based on its project's completion statuses
  const isTaskComplete = useCallback((task: TaskDoc): boolean => {
    const project = projects.find(p => p.id === task.projectId)
    const statuses = project?.statuses ?? DEFAULT_STATUSES
    const completionStatusIds = statuses.filter(s => s.isCompletionState).map(s => s.id)
    return completionStatusIds.includes(task.status)
  }, [projects])

  // Get completion status IDs for a specific project
  const getProjectCompletionStatusIds = useCallback((projectId: string): string[] => {
    const project = projects.find(p => p.id === projectId)
    const statuses = project?.statuses ?? DEFAULT_STATUSES
    return statuses.filter(s => s.isCompletionState).map(s => s.id)
  }, [projects])

  // Helper: Check if a specific task's project has completion states
  const taskProjectHasCompletionStates = useCallback((taskProjectId: string): boolean => {
    const project = projects.find(p => p.id === taskProjectId)
    if (!project) return false
    const statuses = project.statuses ?? DEFAULT_STATUSES
    return statuses.some(s => s.isCompletionState)
  }, [projects])

  // V2 State
  const [userSelectedSection, setUserSelectedSection] = useState<SectionKey | null>(null)
  const [showOnlyMine, setShowOnlyMine] = useState(false)

  // Apply filters to tasks
  const { filteredTasksByDate, allTasks, filteredTaskCount, sectionCounts } = useMemo(() => {
    const allTasks = [
      ...tasksByDate.overdue,
      ...tasksByDate.today,
      ...tasksByDate.upcoming,
      ...tasksByDate.later,
      ...tasksByDate.noDate
    ]

    // Apply parent filters first
    // Note: We pass ["done"] as a fallback for the overdue filter logic, but actual completion
    // state is determined per-task based on each task's project completion statuses
    let filtered = filterControls.applyFilters(allTasks, userDoc?.uid, ["done"])

    // Apply "Only mine" toggle - show tasks where I am the only assignee
    if (showOnlyMine && userDoc?.uid) {
      filtered = filtered.filter(task =>
        task.assignees.length === 1 && task.assignees[0] === userDoc.uid
      )
    }

    // Group back into date sections
    const grouped = {
      overdue: filtered.filter(t => {
        if (!t.endDate) return false
        const dueDate = t.endDate.toDate ? t.endDate.toDate() : new Date(t.endDate)
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        dueDate.setHours(0, 0, 0, 0)
        return dueDate < today
      }),
      today: filtered.filter(t => {
        if (!t.endDate) return false
        const dueDate = t.endDate.toDate ? t.endDate.toDate() : new Date(t.endDate)
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        dueDate.setHours(0, 0, 0, 0)
        return dueDate.getTime() === today.getTime()
      }),
      upcoming: filtered.filter(t => {
        if (!t.endDate) return false
        const dueDate = t.endDate.toDate ? t.endDate.toDate() : new Date(t.endDate)
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        dueDate.setHours(0, 0, 0, 0)
        const sevenDaysFromNow = new Date(today)
        sevenDaysFromNow.setDate(today.getDate() + 7)
        return dueDate > today && dueDate <= sevenDaysFromNow
      }),
      later: filtered.filter(t => {
        if (!t.endDate) return false
        const dueDate = t.endDate.toDate ? t.endDate.toDate() : new Date(t.endDate)
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const sevenDaysFromNow = new Date(today)
        sevenDaysFromNow.setDate(today.getDate() + 7)
        dueDate.setHours(0, 0, 0, 0)
        return dueDate > sevenDaysFromNow
      }),
      noDate: filtered.filter(t => !t.endDate)
    }

    const sectionCounts = {
      all: filtered.length,
      overdue: grouped.overdue.length,
      today: grouped.today.length,
      upcoming: grouped.upcoming.length,
      later: grouped.later.length,
      noDate: grouped.noDate.length
    }

    return {
      filteredTasksByDate: grouped,
      allTasks,
      filteredTaskCount: filtered.length,
      sectionCounts
    }
  }, [tasksByDate, filterControls.filters, filterControls.applyFilters, userDoc?.uid, showOnlyMine])

  // Compute the effective selected section: user's manual selection OR intelligent default
  const effectiveSelectedSection = useMemo(() => {
    // If user has manually selected a tab, use that
    if (userSelectedSection !== null) {
      return userSelectedSection
    }

    // Otherwise, use intelligent default based on task counts
    return getIntelligentDefaultTab(sectionCounts)
  }, [userSelectedSection, sectionCounts])

  // Update task counts
  useEffect(() => {
    onTaskCountsChange({ total: allTasks.length, filtered: filteredTaskCount })
  }, [allTasks.length, filteredTaskCount, onTaskCountsChange])

  // Task modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [taskModalStatus, setTaskModalStatus] = useState<TaskStatus>("not_started")
  const [selectedTask, setSelectedTask] = useState<TaskDoc | null>(null)
  const [drawerVisibility, setDrawerVisibility] = useState(true)

  // Delete confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [taskToDelete, setTaskToDelete] = useState<TaskDoc | null>(null)

  // We need useTasks hook for update/delete operations only
  // Create operations call createTaskDb directly with projectId from the form
  const { updateTask, deleteTask: deleteTaskFn } = useTasks(
    userDoc?.activeWorkspaceId,
    selectedTask?.projectId || taskToDelete?.projectId || null,
    DEFAULT_STATUSES  // Use default statuses since we only need CRUD functions, not tasksByStatus
  )

  // Drawer/Modal coordination: Hide drawer when project modal opens, show when it closes
  useEffect(() => {
    if (projectModalState.type === "create" && taskModalOpen) {
      // Hide drawer (but keep it mounted)
      setDrawerVisibility(false)
    } else if (projectModalState.type === null && !drawerVisibility) {
      // Show drawer again when modal closes
      setDrawerVisibility(true)
    }
  }, [projectModalState.type, taskModalOpen, drawerVisibility])

  // Handle newly created project
  useEffect(() => {
    if (lastCreatedProjectId && !drawerVisibility) {
      // Project was successfully created - update selection
      setSelectedProjectId(lastCreatedProjectId)
    }
  }, [lastCreatedProjectId, drawerVisibility])

  const handleOpenTaskModal = () => {
    setSelectedTask(null)
    setTaskModalStatus("not_started")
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
    projectId?: string
  }) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId) {
      throw new Error("User not authenticated")
    }

    if (!data.projectId) {
      throw new Error("Project is required")
    }

    // Ensure current user is always included in assignees for My Tasks
    const assignees = data.assignees.includes(userDoc.uid)
      ? data.assignees
      : [userDoc.uid, ...data.assignees]

    // Call createTaskDb directly with the projectId from the form
    const taskId = await createTaskDb(db, {
      workspaceId: userDoc.activeWorkspaceId,
      projectId: data.projectId,
      userId: userDoc.uid,
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: data.status,
      startDate: data.startDate,
      startTime: data.startTime,
      endDate: data.endDate,
      endTime: data.endTime,
      assignees: assignees,
      tags: data.tags,
      subtasks: data.subtasks,
      links: data.links,
      mailAttachments: data.mailAttachments
    })

    // Track task creation
    track.taskCreated({
      taskId: taskId || 'unknown',
      workspaceId: userDoc.activeWorkspaceId,
      projectId: data.projectId,
      status: data.status,
      priority: data.priority,
      hasAssignees: assignees.length > 0,
      assigneeCount: assignees.length,
      hasSubtasks: data.subtasks.length > 0,
      hasTags: data.tags.length > 0,
      hasDueDate: !!data.endDate,
      fromView: 'myTasks',
      creatorIsAssignee: true, // Always true in My Tasks view
      hasMultipleAssignees: assignees.length > 1
    })

    // Send assignment notifications (exclude self-assignment notification)
    const otherAssignees = assignees.filter(id => id !== userDoc.uid)
    if (otherAssignees.length > 0) {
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
        projectId: data.projectId,
        priority: data.priority,
        dueDate,
        notificationType: "assigned",
        recipientUserIds: otherAssignees,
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
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId || !selectedTask) {
      throw new Error("User not authenticated or no task selected")
    }

    const oldAssignees = selectedTask.assignees || []
    const isCompletingTask = data.status === "done" && selectedTask.status !== "done"

    await updateTask(taskId, data)

    const userName = userDoc.displayName || userDoc.email || "Someone"
    const taskTitle = data.title || selectedTask.title || "Task"
    const taskDescription = data.description !== undefined ? data.description : selectedTask.description
    const priority = data.priority || selectedTask.priority

    // Handle task completion notifications
    if (isCompletingTask) {
      sendTaskCompletionNotifications({
        completerName: userName,
        completerUserId: userDoc.uid,
        creatorUserId: selectedTask.createdBy,
        assigneeUserIds: data.assignees || selectedTask.assignees || [],
        taskId,
        taskTitle,
        taskDescription,
        projectId: selectedTask.projectId,
        priority,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send completion notifications:", error)
      })
    }

    // Handle assignee change notifications
    if (data.assignees !== undefined) {
      const assigneeChanges = detectAssigneeChanges(oldAssignees, data.assignees)

      const endDate = data.endDate !== undefined ? data.endDate : selectedTask.endDate
      const dueDate = endDate
        ? (endDate instanceof Date ? endDate : endDate?.toDate()).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : null

      if (assigneeChanges.added.length > 0) {
        sendAssignmentNotifications({
          assignerName: userName,
          assignerUserId: userDoc.uid,
          taskId,
          taskTitle,
          taskDescription,
          projectId: selectedTask.projectId,
          priority,
          dueDate,
          notificationType: "assigned",
          recipientUserIds: assigneeChanges.added,
          workspaceId: userDoc.activeWorkspaceId,
        }).catch((error) => {
          console.error("Failed to send assignment notifications:", error)
        })
      }

      if (assigneeChanges.removed.length > 0) {
        sendAssignmentNotifications({
          assignerName: userName,
          assignerUserId: userDoc.uid,
          taskId,
          taskTitle,
          taskDescription,
          projectId: selectedTask.projectId,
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

    // Handle task update notifications
    const taskChanges = detectTaskChanges(selectedTask, data)
    const hasNonCompletionChanges = taskChanges.some((change) =>
      change.field !== "status" || data.status !== "done"
    )
    const hasNonAssigneeChanges = taskChanges.some((change) => change.field !== "assignees")

    // Track task update
    if (taskChanges.length > 0) {
      track.taskUpdated({
        taskId,
        workspaceId: userDoc.activeWorkspaceId,
        projectId: selectedTask.projectId,
        fieldsChanged: taskChanges.map(c => c.field)
      })
    }

    if (taskChanges.length > 0 && hasNonAssigneeChanges && (!isCompletingTask || hasNonCompletionChanges)) {
      const assigneesToNotify = data.assignees !== undefined ? data.assignees : selectedTask.assignees || []

      sendTaskUpdateNotifications({
        updaterName: userName,
        updaterUserId: userDoc.uid,
        assigneeUserIds: assigneesToNotify,
        taskId,
        taskTitle,
        projectId: selectedTask.projectId,
        changes: taskChanges,
        workspaceId: userDoc.activeWorkspaceId,
      }).catch((error) => {
        console.error("Failed to send update notifications:", error)
      })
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
    if (!taskToDelete || !userDoc?.activeWorkspaceId) return

    try {
      // Track task deletion
      track.taskDeleted({
        taskId: taskToDelete.id,
        workspaceId: userDoc.activeWorkspaceId,
        projectId: taskToDelete.projectId
      })

      await deleteTaskFn(taskToDelete.id)
      setDeleteModalOpen(false)
      setTaskToDelete(null)
    } catch (error) {
      console.error("Failed to delete task:", error)
      alert("Failed to delete task. Please try again.")
    }
  }

  const handleToggleComplete = async (task: TaskDoc) => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId) {
      alert("User not authenticated")
      return
    }

    // Get project's statuses to determine completion states
    const project = projects.find(p => p.id === task.projectId)
    const projectStatuses = project?.statuses ?? DEFAULT_STATUSES

    // Find first completion and non-completion status
    const firstCompletionStatus = projectStatuses.find(s => s.isCompletionState)
    const firstNonCompletionStatus = projectStatuses.find(s => !s.isCompletionState)

    if (!firstCompletionStatus || !firstNonCompletionStatus) {
      console.error("Cannot toggle task: Missing required statuses")
      return
    }

    const oldStatus = task.status
    const isCurrentlyComplete = isTaskComplete(task)
    const newStatus: TaskStatus = isCurrentlyComplete
      ? firstNonCompletionStatus.id
      : firstCompletionStatus.id
    const projectCompletionIds = getProjectCompletionStatusIds(task.projectId)
    const isCompletingTask = !isCurrentlyComplete && projectCompletionIds.includes(newStatus)

    try {
      await updateTaskDb(db, task.workspaceId, task.projectId, task.id, {
        status: newStatus
      })

      // Track status change
      track.taskStatusChanged({
        taskId: task.id,
        workspaceId: userDoc.activeWorkspaceId,
        projectId: task.projectId,
        fromStatus: oldStatus,
        toStatus: newStatus,
        viaMethod: 'toggle'
      })

      // Track task completion (only when moving from not-done to done)
      if (isCompletingTask) {
        const timeToCompleteMs = Date.now() - task.createdAt.toMillis()
        track.taskCompleted({
          taskId: task.id,
          workspaceId: userDoc.activeWorkspaceId,
          projectId: task.projectId,
          timeToCompleteMs,
          fromView: 'myTasks'
        })

        const userName = userDoc.displayName || userDoc.email || "Someone"

        sendTaskCompletionNotifications({
          completerName: userName,
          completerUserId: userDoc.uid,
          creatorUserId: task.createdBy,
          assigneeUserIds: task.assignees || [],
          taskId: task.id,
          taskTitle: task.title,
          taskDescription: task.description,
          projectId: task.projectId,
          priority: task.priority,
          workspaceId: userDoc.activeWorkspaceId,
        }).catch((error) => {
          console.error("Failed to send completion notifications:", error)
        })
      }
    } catch (error) {
      console.error("Failed to toggle task completion:", error)
      alert("Failed to update task. Please try again.")
    }
  }

  // Get project name for a task
  const getProjectName = (projectId: string) => {
    const project = projects.find(p => p.id === projectId)
    return project?.name
  }

  // Compute summary stats
  const summaryStats = useMemo(() => {
    const done = allTasks.filter(task => isTaskComplete(task)).length
    const open = allTasks.length - done
    const overdue = sectionCounts.overdue
    return { open, done, overdue }
  }, [allTasks, sectionCounts.overdue, isTaskComplete])

  if (loading) {
    return (
      <main className="flex-1 overflow-hidden flex items-center justify-center">
        <div className="text-slate-500">Loading your tasks...</div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="flex-1 overflow-hidden flex items-center justify-center">
        <div className="text-red-600">Error: {error}</div>
      </main>
    )
  }

  const sections: DateSection[] = [
    { key: "all", ...sectionConfig.all },
    { key: "overdue", ...sectionConfig.overdue },
    { key: "today", ...sectionConfig.today },
    { key: "upcoming", ...sectionConfig.upcoming },
    { key: "later", ...sectionConfig.later },
    { key: "noDate", ...sectionConfig.noDate }
  ]

  const selectedSectionTasks = effectiveSelectedSection === "all"
    ? [
        ...filteredTasksByDate.overdue,
        ...filteredTasksByDate.today,
        ...filteredTasksByDate.upcoming,
        ...filteredTasksByDate.later,
        ...filteredTasksByDate.noDate
      ]
    : filteredTasksByDate[effectiveSelectedSection]
  const selectedSectionInfo = sectionConfig[effectiveSelectedSection]

  return (
    <main className="flex-1 overflow-hidden flex flex-col h-full bg-slate-50">
      {/* Task Creation/Edit Drawer - Only render when open for better performance */}
      {taskModalOpen && (
        <CreateTaskDrawer
          open={taskModalOpen}
          visible={drawerVisibility}
          status={taskModalStatus}
          task={selectedTask}
          projects={projects}
          defaultProjectId={filterControls.filters.projectFilter.length === 1 ? filterControls.filters.projectFilter[0] : null}
          statuses={statuses}
          onClose={() => {
            setTaskModalOpen(false)
            setSelectedTask(null)
          }}
          onCreate={handleCreateTask}
          onUpdate={handleUpdateTask}
          onCreateProject={() => {
            onProjectModalStateChange({ type: "create" })
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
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

      {/* 3-Column Layout */}
      <div className="px-4 pt-4 pb-6 overflow-x-auto overflow-y-hidden flex-1">
        <div className="mx-auto max-w-6xl min-w-[900px] flex gap-4 h-full">
          {/* Left Rail: Summary Navigation */}
          <aside className="block w-[220px] flex-shrink-0 self-start">
            <nav aria-label="Sections" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <ul className="space-y-1">
              {sections.map((section) => (
                <li key={section.key}>
                  <button
                    onClick={() => setUserSelectedSection(section.key)}
                    className={`w-full flex items-center justify-between rounded-xl px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms] ${
                      effectiveSelectedSection === section.key
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>{section.title}</span>
                    <span className="text-xs text-slate-500">{sectionCounts[section.key]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          </aside>

          {/* Main Content: Selected Section Only */}
          <main className="flex-1 min-w-0 overflow-y-auto no-scrollbar">
            {/* No tasks at all */}
            {allTasks.length === 0 ? (
              <div className="text-sm text-slate-500 italic text-center py-12 mb-10">
                No tasks assigned to you
              </div>
            ) : selectedSectionTasks.length === 0 ? (
              <div className="text-sm text-slate-500 italic mb-10">
                {selectedSectionInfo.emptyMessage}
              </div>
            ) : (
              <ul className="space-y-2 mb-10">
                {selectedSectionTasks.map((task) => (
                  <li key={task.id} className="animate-card-in">
                    <TaskCard
                      task={task}
                      onClick={() => handleTaskClick(task)}
                      onDelete={handleDeleteTaskClick}
                      onToggleComplete={taskProjectHasCompletionStates(task.projectId) ? handleToggleComplete : undefined}
                      projectName={getProjectName(task.projectId)}
                      highlighted={highlightedTaskId === task.id}
                      isComplete={isTaskComplete(task)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {/* Spacer for bottom scroll padding */}
            <div className="h-10 flex-shrink-0" aria-hidden="true" />
          </main>

          {/* Right Rail: Controls + Summary */}
          <aside className="block w-[260px] flex-shrink-0 self-start">
          <div className="space-y-3">
          {/* Controls Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex items-center justify-between">
            <button
              onClick={() => setShowOnlyMine(!showOnlyMine)}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-sm shadow-sm transition-colors duration-[120ms] ${
                showOnlyMine
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span className="size-1.5 rounded-full" style={{ backgroundColor: showOnlyMine ? "#4C63D9" : "#CBD5E1" }} />
              Only mine
            </button>
            <button
              onClick={handleOpenTaskModal}
              className="rounded-2xl bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform duration-[120ms]"
            >
              New Task
            </button>
          </div>

          {/* Summary Stats Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Summary</h3>
            <ul className="text-sm text-slate-700 space-y-1">
              <li className="flex justify-between">
                <span>Open</span>
                <span>{summaryStats.open}</span>
              </li>
              <li className="flex justify-between">
                <span>Done</span>
                <span>{summaryStats.done}</span>
              </li>
            </ul>
          </section>
          </div>
          </aside>
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes card-in {
          0% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-card-in {
          animation: card-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }

        /* Hide scrollbar while keeping scroll functionality */
        .no-scrollbar {
          scrollbar-width: none; /* Firefox */
          -ms-overflow-style: none; /* Internet Explorer 10+ */
        }
        .no-scrollbar::-webkit-scrollbar {
          display: none; /* Chrome, Safari, Opera */
        }
      `}</style>
    </main>
  )
}
