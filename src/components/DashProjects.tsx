import { useEffect, useState } from "react"
import { Menu } from "@headlessui/react"
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent
} from "@dnd-kit/core"
import { arrayMove } from "@dnd-kit/sortable"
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
import Modal from "./Modal"
import KanbanColumn from "./KanbanColumn"
import CreateTaskModal from "./CreateTaskModal"
import TaskCard from "./TaskCard"
import type { TaskStatus, TaskDoc } from "~/utils/db"

type ModalType = "create" | "edit" | "delete" | null

export default function DashProjects() {
  const { userDoc } = useUser()
  const {
    projects,
    loading,
    createProject,
    setActiveProject,
    updateProject,
    deleteProject
  } = useProjects(userDoc?.activeWorkspaceId)

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [modalType, setModalType] = useState<ModalType>(null)
  const [selectedProject, setSelectedProject] = useState<{
    id: string
    name: string
  } | null>(null)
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

  // Drag and drop state
  const [activeId, setActiveId] = useState<string | null>(null)
  const [activeDragTask, setActiveDragTask] = useState<TaskDoc | null>(null)

  // Configure sensors for drag and drop
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8 // Require 8px movement before activating drag
      }
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 8
      }
    }),
    useSensor(KeyboardSensor)
  )


  // Sync activeProjectId with userDoc on mount and when it changes
  useEffect(() => {
    if (userDoc?.activeProjectId) {
      setActiveProjectId(userDoc.activeProjectId)
    } else if (projects.length > 0) {
      // Fallback to first project if no active project
      setActiveProjectId(projects[0].id)
    }
  }, [userDoc?.activeProjectId, projects])

  const handleProjectSwitch = async (projectId: string) => {
    if (!userDoc?.uid) return
    setActiveProjectId(projectId)
    try {
      await setActiveProject(userDoc.uid, projectId)
    } catch (error) {
      console.error("Failed to set active project:", error)
    }
  }

  const openCreateModal = () => {
    setProjectName("")
    setModalType("create")
  }

  const openEditModal = (project: { id: string; name: string }) => {
    setSelectedProject(project)
    setProjectName(project.name)
    setModalType("edit")
  }

  const openDeleteModal = (project: { id: string; name: string }) => {
    setSelectedProject(project)
    setModalType("delete")
  }

  const closeModal = () => {
    setModalType(null)
    setSelectedProject(null)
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
      setActiveProjectId(newProjectId)
      closeModal()
    } catch (error) {
      console.error("Failed to create project:", error)
      alert("Failed to create project. Please try again.")
    }
  }

  const handleUpdateProject = async () => {
    if (
      !projectName?.trim() ||
      !selectedProject ||
      !userDoc?.activeWorkspaceId
    ) {
      return
    }

    try {
      await updateProject(userDoc.activeWorkspaceId, selectedProject.id, {
        name: projectName.trim()
      })
      closeModal()
    } catch (error) {
      console.error("Failed to update project:", error)
      alert("Failed to update project. Please try again.")
    }
  }

  const handleDeleteProject = async () => {
    if (!selectedProject || !userDoc?.activeWorkspaceId) {
      return
    }

    try {
      await deleteProject(userDoc.activeWorkspaceId, selectedProject.id)

      // If deleting the active project, switch to another one
      if (activeProjectId === selectedProject.id && projects.length > 1) {
        const nextProject = projects.find((p) => p.id !== selectedProject.id)
        if (nextProject && userDoc?.uid) {
          await setActiveProject(userDoc.uid, nextProject.id)
          setActiveProjectId(nextProject.id)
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
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId) {
      throw new Error("User not authenticated")
    }

    await createTask({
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
    if (!taskToDelete) return

    try {
      await deleteTask(taskToDelete.id)
      setDeleteModalOpen(false)
      setTaskToDelete(null)
    } catch (error) {
      console.error("Failed to delete task:", error)
      alert("Failed to delete task. Please try again.")
    }
  }

  // Drag and drop handlers
  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    setActiveId(active.id as string)

    // Find the task being dragged
    const allTasks = [...tasksByStatus.not_started, ...tasksByStatus.in_progress, ...tasksByStatus.done]
    const draggedTask = allTasks.find((task) => task.id === active.id)
    setActiveDragTask(draggedTask || null)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event

    if (!over) {
      setActiveId(null)
      setActiveDragTask(null)
      return
    }

    const activeId = active.id as string
    const overId = over.id as string

    // Find which column we're in (over can be a task or a column)
    let targetStatus: TaskStatus | null = null
    let targetTasks: TaskDoc[] = []

    // Check if we're dropping directly on a column
    if (overId === "not_started" || overId === "in_progress" || overId === "done") {
      targetStatus = overId as TaskStatus
      targetTasks = tasksByStatus[targetStatus]
    } else {
      // We're dropping on a task, find which column it's in
      if (tasksByStatus.not_started.some((t) => t.id === overId)) {
        targetStatus = "not_started"
        targetTasks = tasksByStatus.not_started
      } else if (tasksByStatus.in_progress.some((t) => t.id === overId)) {
        targetStatus = "in_progress"
        targetTasks = tasksByStatus.in_progress
      } else if (tasksByStatus.done.some((t) => t.id === overId)) {
        targetStatus = "done"
        targetTasks = tasksByStatus.done
      }
    }

    if (!targetStatus) return

    // Find source status
    let sourceStatus: TaskStatus | null = null
    if (tasksByStatus.not_started.some((t) => t.id === activeId)) {
      sourceStatus = "not_started"
    } else if (tasksByStatus.in_progress.some((t) => t.id === activeId)) {
      sourceStatus = "in_progress"
    } else if (tasksByStatus.done.some((t) => t.id === activeId)) {
      sourceStatus = "done"
    }

    if (!sourceStatus) return

    // Calculate new order
    let newOrder = 0

    if (targetTasks.length === 0) {
      // Empty column, use order 0
      newOrder = 0
    } else if (overId === targetStatus) {
      // Dropped on column, place at end
      newOrder = Math.max(...targetTasks.map((t) => t.order || 0)) + 1000
    } else {
      // Dropped on a specific task
      const overIndex = targetTasks.findIndex((t) => t.id === overId)
      const activeIndex = targetTasks.findIndex((t) => t.id === activeId)

      if (sourceStatus === targetStatus && activeIndex !== -1 && overIndex !== -1) {
        // Reordering within same column
        if (activeIndex === overIndex) return // No change

        // Use arrayMove to simulate the reorder and get correct neighboring tasks
        const reorderedTasks = arrayMove(targetTasks, activeIndex, overIndex)
        const newIndex = overIndex

        // Calculate order based on position in the reordered array
        if (newIndex === 0) {
          // Moving to top - place before the next task
          newOrder = (reorderedTasks[1]?.order || 1000) - 1000
        } else if (newIndex === reorderedTasks.length - 1) {
          // Moving to bottom - place after the previous task
          newOrder = (reorderedTasks[newIndex - 1]?.order || 0) + 1000
        } else {
          // Moving between tasks - average of adjacent orders
          const prevOrder = reorderedTasks[newIndex - 1]?.order || 0
          const nextOrder = reorderedTasks[newIndex + 1]?.order || prevOrder + 2000
          newOrder = Math.floor((prevOrder + nextOrder) / 2)
        }
      } else {
        // Moving between columns - insert at drop position
        if (overIndex === 0) {
          newOrder = (targetTasks[0]?.order || 1000) - 1000
        } else if (overIndex >= targetTasks.length - 1) {
          newOrder = (targetTasks[targetTasks.length - 1]?.order || 0) + 1000
        } else {
          const prevOrder = targetTasks[overIndex - 1]?.order || 0
          const nextOrder = targetTasks[overIndex]?.order || prevOrder + 2000
          newOrder = Math.floor((prevOrder + nextOrder) / 2)
        }
      }
    }

    // Move the task
    try {
      // Find the task being moved
      const allTasks = [...tasksByStatus.not_started, ...tasksByStatus.in_progress, ...tasksByStatus.done]
      const movedTask = allTasks.find((t) => t.id === activeId)

      const isCompletingTask = targetStatus === "done" && sourceStatus !== "done"

      await moveTask(activeId, targetStatus, newOrder)

      // Send completion notifications if task moved to done
      if (isCompletingTask && movedTask && userDoc?.uid && userDoc?.activeWorkspaceId) {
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
    } finally {
      // Clear drag state only after database update completes
      setActiveId(null)
      setActiveDragTask(null)
    }
  }

  if (loading) {
    return (
      <main className="flex-1 overflow-hidden flex items-center justify-center">
        <div className="text-gray-500">Loading projects...</div>
      </main>
    )
  }

  return (
    <main className="flex-1 overflow-hidden">
      {/* Create/Edit Project Modal */}
      <Modal
        open={modalType === "create" || modalType === "edit"}
        onClose={closeModal}
        ariaLabel={modalType === "create" ? "Create Project" : "Edit Project"}
      >
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">
            {modalType === "create" ? "Create New Project" : "Edit Project"}
          </h2>
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="Project name"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                modalType === "create"
                  ? handleCreateProject()
                  : handleUpdateProject()
              }
            }}
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={closeModal}
              className="px-4 py-2 rounded-lg border hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              onClick={
                modalType === "create"
                  ? handleCreateProject
                  : handleUpdateProject
              }
              className="px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700"
            >
              {modalType === "create" ? "Create" : "Save"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={modalType === "delete"}
        onClose={closeModal}
        ariaLabel="Delete Project"
      >
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Delete Project</h2>
          <p className="text-gray-600">
            Are you sure you want to delete{" "}
            <span className="font-semibold">{selectedProject?.name}</span>? This
            action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={closeModal}
              className="px-4 py-2 rounded-lg border hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteProject}
              className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>

      {/* Tabs for projects */}
      <div className="flex items-center px-6 py-2 border-b bg-white">
        {projects.map((project) => (
          <div key={project.id} className="flex items-center mr-2">
            <button
              onClick={() => handleProjectSwitch(project.id)}
              className={`px-3 py-1 rounded-l-lg font-medium ${
                activeProjectId === project.id
                  ? "bg-purple-100 text-purple-700"
                  : "hover:bg-gray-100"
              }`}
            >
              {project.name}
            </button>
            <Menu as="div" className="relative">
              <Menu.Button
                className={`px-2 py-1 rounded-r-lg ${
                  activeProjectId === project.id
                    ? "bg-purple-100 text-purple-700 hover:bg-purple-200"
                    : "hover:bg-gray-100"
                }`}
              >
                <svg
                  className="w-4 h-4"
                  fill="currentColor"
                  viewBox="0 0 16 16"
                >
                  <circle cx="8" cy="3" r="1.5" />
                  <circle cx="8" cy="8" r="1.5" />
                  <circle cx="8" cy="13" r="1.5" />
                </svg>
              </Menu.Button>
              <Menu.Items className="absolute left-0 mt-1 w-40 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10">
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={() => openEditModal(project)}
                      className={`w-full text-left px-4 py-2 text-sm ${
                        active ? "bg-gray-100" : ""
                      }`}
                    >
                      Edit
                    </button>
                  )}
                </Menu.Item>
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={() => openDeleteModal(project)}
                      className={`w-full text-left px-4 py-2 text-sm text-red-600 ${
                        active ? "bg-gray-100" : ""
                      }`}
                      disabled={projects.length === 1}
                    >
                      Delete
                    </button>
                  )}
                </Menu.Item>
              </Menu.Items>
            </Menu>
          </div>
        ))}
        <button
          onClick={openCreateModal}
          className="px-2 py-1 rounded-lg border hover:bg-gray-100"
        >
          + Add Project
        </button>
      </div>

      {/* Task Creation/Edit Modal */}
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

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false)
          setTaskToDelete(null)
        }}
        ariaLabel="Delete Task"
      >
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Delete Task</h2>
          <p className="text-gray-600">
            Are you sure you want to delete this task?
          </p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setDeleteModalOpen(false)
                setTaskToDelete(null)
              }}
              className="px-4 py-2 rounded-lg border hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmDelete}
              className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>

      {/* Project Content */}
      <div className="p-6 overflow-y-auto h-full">
        {tasksLoading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-gray-500">Loading tasks...</div>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="grid grid-cols-3 gap-6">
              <KanbanColumn
                title="Not Started"
                status="not_started"
                tasks={tasksByStatus.not_started}
                onAddTask={handleAddTask}
                onTaskClick={handleTaskClick}
                onDeleteTask={handleDeleteTaskClick}
                activeId={activeId}
              />
              <KanbanColumn
                title="In Progress"
                status="in_progress"
                tasks={tasksByStatus.in_progress}
                onAddTask={handleAddTask}
                onTaskClick={handleTaskClick}
                onDeleteTask={handleDeleteTaskClick}
                activeId={activeId}
              />
              <KanbanColumn
                title="Done"
                status="done"
                tasks={tasksByStatus.done}
                onAddTask={handleAddTask}
                onTaskClick={handleTaskClick}
                onDeleteTask={handleDeleteTaskClick}
                activeId={activeId}
              />
            </div>
            <DragOverlay>
              {activeDragTask ? (
                <TaskCard
                  task={activeDragTask}
                  onClick={() => {}}
                  onDelete={() => {}}
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>
    </main>
  )
}