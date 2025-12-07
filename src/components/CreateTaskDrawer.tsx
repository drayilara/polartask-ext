//@ts-nocheck
import { useState, useEffect, useMemo, useRef } from "react"
import { Disclosure } from "@headlessui/react"
import { Drawer } from "./Drawer"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useTimezone } from "~/hooks/useTimezone"
import { useTaskReminders, useNewTaskReminders } from "~/hooks/useTaskReminders"
import type { TaskStatus, TaskPriority, SubtaskDoc, LinkDoc, MailAttachmentDoc, TaskDoc, StatusDefinition, ProjectDoc } from "~/utils/db"
import { DEFAULT_STATUSES } from "~/utils/db"
import { getTagColor } from "~/utils/tagColors"
import { CommentsSection } from "./CommentsSection"
import { ReminderPicker } from "./ReminderPicker"
import { ReminderList } from "./ReminderList"
// Tag registry sync now happens automatically in db.ts task CRUD operations

/* ---------- Keyframe Animations ---------- */
const styleSheet = document.createElement("style")
styleSheet.textContent = `
  @keyframes scaleIn {
    from {
      opacity: 0;
      transform: scale(0.3);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
`
if (!document.head.querySelector('style[data-scale-in]')) {
  styleSheet.setAttribute('data-scale-in', 'true')
  document.head.appendChild(styleSheet)
}

/* ---------- Color Palette ---------- */
const COLOR_PALETTE = [
  { id: "rose", label: "Urgent", style: { background: "#fecdd3", boxShadow: "inset 0 0 0 2px #fda4af" } },
  { id: "sky", label: "Default", style: { background: "#bae6fd", boxShadow: "inset 0 0 0 2px #7dd3fc" } },
  { id: "emerald", label: "Success", style: { background: "#bbf7d0", boxShadow: "inset 0 0 0 2px #86efac" } },
  { id: "amber", label: "Pending", style: { background: "#fef3c7", boxShadow: "inset 0 0 0 2px #fde68a" } },
  { id: "violet", label: "Planning", style: { background: "#ede9fe", boxShadow: "inset 0 0 0 2px #ddd6fe" } },
  { id: "orange", label: "Deadline", style: { background: "#fed7aa", boxShadow: "inset 0 0 0 2px #fdba74" } },
]

/* ---------- Priority Migration ---------- */
// Map old 4-level priority values to new 3-level system
const migratePriority = (priority: any): TaskPriority => {
  const map: Record<string, TaskPriority> = {
    // Old values → New values
    low: "standard",
    normal: "standard",
    high: "priority",
    // New values (identity mapping)
    standard: "standard",
    priority: "priority",
    urgent: "urgent"
  }
  return map[priority] || "standard"
}

type TaskFormData = {
  title: string
  description: string
  priority: TaskPriority
  status: TaskStatus
  color: string | null
  subtasks: SubtaskDoc[]
  links: LinkDoc[]
  mailAttachments: MailAttachmentDoc[]
  startDate: Date | null
  startTime: string | null
  endDate: Date | null
  endTime: string | null
  assignees: string[]
  tags: string[]
  pendingReminders?: Array<{ fireAt: Date }> // Reminders to create after task is created
}

type CreateTaskDrawerProps = {
  open: boolean
  visible?: boolean // Controls visual visibility when mounted
  status: TaskStatus
  task?: TaskDoc | null // Optional task for edit mode
  projects?: ProjectDoc[] // Optional projects list (for My Tasks view)
  defaultProjectId?: string | null // Pre-selected project
  projectName?: string // Direct project name (used when projects array not available)
  statuses?: StatusDefinition[] // Optional status definitions (dynamic system)
  availableTags?: string[] // Available tags for autocomplete
  onClose: () => void
  onCreate: (data: TaskFormData & { projectId?: string }) => Promise<void>
  onUpdate?: (taskId: string, data: Partial<TaskFormData>) => Promise<void>
  onCreateProject?: () => void // Callback to open project creation modal
}

export default function CreateTaskDrawer({
  open,
  visible = true,
  status,
  task,
  projects,
  defaultProjectId,
  projectName: directProjectName,
  statuses = DEFAULT_STATUSES, // Default to standard 3 statuses
  availableTags = [],
  onClose,
  onCreate,
  onUpdate,
  onCreateProject
}: CreateTaskDrawerProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const timezone = useTimezone(userDoc?.uid, userDoc?.activeWorkspaceId)

  // Store the task ID in state when editing
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const isEditMode = !!editingTaskId

  // Project selection for My Tasks view (when creating new task)
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)

  // Get project name for the current task (needed for reminders)
  // Priority: 1) Direct projectName prop, 2) Look up from projects array by task or selected, 3) Fallback
  const currentProjectName = useMemo(() => {
    // If direct project name is provided, use it
    if (directProjectName) {
      return directProjectName
    }
    // Try to look up from projects array (for editing existing task)
    if (task?.projectId && projects) {
      const project = projects.find(p => p.id === task.projectId)
      if (project?.name) return project.name
    }
    // Try to look up from projects array (for creating new task with selected project)
    if (selectedProjectId && projects) {
      const project = projects.find(p => p.id === selectedProjectId)
      if (project?.name) return project.name
    }
    return "Unknown Project"
  }, [directProjectName, task?.projectId, selectedProjectId, projects])

  // Check if task is in a completion state (to hide reminders section)
  const isTaskCompleted = useMemo(() => {
    if (!isEditMode || !task?.status) return false
    const currentStatus = statuses.find(s => s.id === task.status)
    return currentStatus?.isCompletionState === true
  }, [isEditMode, task?.status, statuses])

  // Reminders - use different hooks for edit vs create mode
  const {
    reminders: existingReminders,
    isLoading: remindersLoading,
    addReminder: addExistingReminder,
    removeReminder: removeExistingReminder,
    maxRemindersReached: existingMaxReached,
  } = useTaskReminders({
    taskId: editingTaskId,
    userId: userDoc?.uid || null,
    workspaceId: userDoc?.activeWorkspaceId || null,
    projectId: task?.projectId || null,
    taskTitle: task?.title || "",
    projectName: currentProjectName,
  })

  // For new tasks, store reminders locally until task is created
  const {
    pendingReminders,
    addPendingReminder,
    removePendingReminder,
    clearPendingReminders,
    maxRemindersReached: pendingMaxReached,
  } = useNewTaskReminders()

  // Helper to get display name for user
  const getUserDisplayName = (member: any) => {
    // Check if this is the current user
    if (member.userId === userDoc?.uid) {
      return "Me"
    }
    // Return full display name or email
    return member.displayName || member.email || "Unknown User"
  }

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<TaskPriority>("standard")
  const [taskStatus, setTaskStatus] = useState<TaskStatus>(status)
  const [color, setColor] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Subtasks state
  const [subtasks, setSubtasks] = useState<SubtaskDoc[]>([])
  const [subtaskInput, setSubtaskInput] = useState("")

  // Drag-and-drop state for subtasks (simple approach)
  type DragState = {
    id: string
    startY: number
    y: number
    index: number
    height: number
  }
  const [drag, setDrag] = useState<DragState | null>(null)
  const subtaskListRef = useRef<HTMLUListElement | null>(null)
  const rowHeight = 52 // Approximate height of subtask row in px

  // Tags state
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState("")
  const [showTagSuggestions, setShowTagSuggestions] = useState(false)
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([])

  // Date/Time state
  const [startDate, setStartDate] = useState<string>("")
  const [startTime, setStartTime] = useState<string>("")
  const [endDate, setEndDate] = useState<string>("")
  const [endTime, setEndTime] = useState<string>("")

  // Assignees state
  const [assignees, setAssignees] = useState<string[]>([])

  // Links state
  const [links, setLinks] = useState<LinkDoc[]>([])
  const [linkTitle, setLinkTitle] = useState("")
  const [linkUrl, setLinkUrl] = useState("")

  // Mail attachments
  const [mailAttachments, setMailAttachments] = useState<MailAttachmentDoc[]>([])

  // Initialize fields when task prop changes (for edit mode)
  // For create mode, fields maintain their state naturally since component stays mounted
  useEffect(() => {
    if (task) {
      // Edit mode - populate from task
      setEditingTaskId(task.id)
      setTitle(task.title || "")
      setDescription(task.description || "")
      setPriority(migratePriority(task.priority))
      setTaskStatus(task.status || status)
      setColor(task.color || null)
      setSubtasks(task.subtasks || [])
      setTags(task.tags || [])
      setStartDate(task.startDate ? new Date(task.startDate.toDate()).toISOString().split('T')[0] : "")
      setStartTime(task.startTime || "")
      setEndDate(task.endDate ? new Date(task.endDate.toDate()).toISOString().split('T')[0] : "")
      setEndTime(task.endTime || "")
      setAssignees(task.assignees || [])
      setLinks(task.links || [])
      setMailAttachments(task.mailAttachments || [])
      setSelectedProjectId(task.projectId || null)
    }
  }, [task, status])

  // Update project selection when defaultProjectId changes (for newly created projects)
  useEffect(() => {
    if (defaultProjectId && open && !task) {
      setSelectedProjectId(defaultProjectId)
    }
  }, [defaultProjectId, open, task])

  // Update taskStatus when status prop changes in create mode
  useEffect(() => {
    if (!task && open) {
      // Only update status in create mode (not edit mode) when drawer opens
      setTaskStatus(status)
    }
  }, [status, task, open])

  // Compute available statuses based on selected project (My Tasks view)
  const availableStatuses = useMemo(() => {
    // In edit mode or Team View (no projects prop), use passed statuses
    if (task || !projects || projects.length === 0) {
      return statuses
    }

    // In create mode for My Tasks: show statuses from selected project only
    if (!selectedProjectId) {
      // No project selected yet - return empty array to disable status dropdown
      return []
    }

    const selectedProject = projects.find(p => p.id === selectedProjectId)
    return selectedProject?.statuses ?? DEFAULT_STATUSES
  }, [selectedProjectId, projects, statuses, task])

  // Auto-reset status when project changes (create mode only)
  useEffect(() => {
    if (!task && selectedProjectId && projects) {
      // Check if current status exists in newly selected project
      const selectedProject = projects.find(p => p.id === selectedProjectId)
      const projectStatuses = selectedProject?.statuses ?? DEFAULT_STATUSES
      const statusExists = projectStatuses.some(s => s.id === taskStatus)

      if (!statusExists) {
        // Current status doesn't exist in new project - reset to first non-completion status
        const firstStatus = projectStatuses.find(s => !s.isCompletionState) || projectStatuses[0]
        if (firstStatus) {
          setTaskStatus(firstStatus.id)
        }
      }
    }
  }, [selectedProjectId, projects, task])

  // Subtask handlers
  const addSubtask = () => {
    if (!subtaskInput.trim()) return
    const newSubtask: SubtaskDoc = {
      id: crypto.randomUUID(),
      title: subtaskInput.trim(),
      completed: false,
      order: subtasks.length
    }
    setSubtasks([...subtasks, newSubtask])
    setSubtaskInput("")
  }

  const removeSubtask = (id: string) => {
    setSubtasks(subtasks.filter((st) => st.id !== id))
  }

  // Helper to sort subtasks: incomplete first, completed last
  const sortSubtasks = (subtaskList: SubtaskDoc[]): SubtaskDoc[] => {
    return [...subtaskList].sort((a, b) => {
      // Incomplete first, completed last
      if (a.completed === b.completed) {
        return a.order - b.order // Maintain original order within groups
      }
      return a.completed ? 1 : -1
    })
  }

  const toggleSubtask = (id: string) => {
    // Toggle completion status
    const updated = subtasks.map((st) =>
      st.id === id ? { ...st, completed: !st.completed } : st
    )

    // Re-sort: incomplete first, completed last
    const sorted = sortSubtasks(updated)

    // Recalculate order values to maintain proper ordering
    const reordered = sorted.map((st, index) => ({ ...st, order: index }))

    setSubtasks(reordered)
  }

  // Tag handlers
  const addTag = async (tagToAdd?: string) => {
    const tag = (tagToAdd || tagInput).trim().toLowerCase()
    if (!tag) return
    if (!tags.includes(tag)) {
      setTags([...tags, tag])
      // Tag will be automatically registered in registry when task is created/updated
    }
    setTagInput("")
    setShowTagSuggestions(false)
  }

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag))
  }

  // Filter tag suggestions based on input
  useEffect(() => {
    if (tagInput.trim()) {
      const input = tagInput.trim().toLowerCase()
      const filtered = availableTags.filter(
        tag => tag.toLowerCase().includes(input) && !tags.includes(tag)
      )
      setTagSuggestions(filtered.slice(0, 5)) // Limit to 5 suggestions
      setShowTagSuggestions(filtered.length > 0)
    } else {
      setShowTagSuggestions(false)
      setTagSuggestions([])
    }
  }, [tagInput, availableTags, tags])

  // Assignee handlers
  const toggleAssignee = (userId: string) => {
    if (assignees.includes(userId)) {
      setAssignees(assignees.filter((id) => id !== userId))
    } else {
      setAssignees([...assignees, userId])
    }
  }

  // Link handlers
  const addLink = () => {
    if (!linkUrl.trim()) return
    const newLink: LinkDoc = {
      id: crypto.randomUUID(),
      title: linkTitle.trim() || linkUrl.trim(),
      url: linkUrl.trim(),
      createdAt: new Date()
    }
    setLinks([...links, newLink])
    setLinkTitle("")
    setLinkUrl("")
  }

  const removeLink = (id: string) => {
    setLinks(links.filter((link) => link.id !== id))
  }

  // Copy to clipboard with feedback
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null)

  const copyToClipboard = (text: string, linkId: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedLinkId(linkId)
      setTimeout(() => setCopiedLinkId(null), 2000)
    })
  }

  // Drag-and-drop handlers for subtasks
  const incompleteSubtasks = useMemo(() => subtasks.filter(st => !st.completed), [subtasks])

  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

  const startDrag = (e: React.PointerEvent, id: string, index: number) => {
    e.preventDefault()
    e.stopPropagation()
    const pointerY = e.clientY
    setDrag({ id, startY: pointerY, y: 0, index, height: rowHeight })

    // Capture pointer for smoother drag
    if (e.currentTarget instanceof Element && e.currentTarget.setPointerCapture && e.pointerId !== undefined) {
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!drag) return
    const pointerY = e.clientY
    const deltaY = pointerY - drag.startY
    setDrag(prev => prev ? { ...prev, y: deltaY } : null)
  }

  const finishDrag = () => {
    if (!drag) return
    const listTop = subtaskListRef.current?.getBoundingClientRect().top ?? 0
    const currentCenterY = drag.startY + drag.y - listTop + drag.height / 2
    let targetIndex = clamp(Math.floor(currentCenterY / rowHeight), 0, incompleteSubtasks.length - 1)

    const from = drag.index
    const to = targetIndex

    if (from !== to) {
      // Reorder incomplete subtasks
      const newOrder = incompleteSubtasks.slice()
      const [moved] = newOrder.splice(from, 1)
      newOrder.splice(to, 0, moved)

      // Update order field sequentially
      const reordered = newOrder.map((st, i) => ({ ...st, order: i }))

      // Merge with completed subtasks
      const completedList = subtasks.filter(st => st.completed)
      setSubtasks([...reordered, ...completedList])
    }
    setDrag(null)
  }

  // Window event listeners for drag
  useEffect(() => {
    if (!drag) return

    const onUp = () => finishDrag()
    const onMove = (e: PointerEvent) => onPointerMove(e)

    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointermove", onMove)
    document.body.style.cursor = "grabbing"

    return () => {
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointermove", onMove)
      document.body.style.cursor = ""
    }
  }, [drag])

  // Visual style helper for subtask animation
  const getSubtaskStyle = (id: string, index: number) => {
    const isDragging = drag && drag.id === id
    let translateY = 0

    if (drag && !isDragging) {
      const listTop = subtaskListRef.current?.getBoundingClientRect().top ?? 0
      const overIndex = clamp(
        Math.floor((drag.startY + drag.y - listTop) / rowHeight),
        0,
        incompleteSubtasks.length - 1
      )

      // Shift items to make space for dragged item
      if (index > drag.index && index <= overIndex) translateY = -rowHeight
      if (index < drag.index && index >= overIndex) translateY = rowHeight
    }

    return {
      transform: `translateY(${isDragging ? drag.y : translateY}px)`,
      zIndex: isDragging ? 10 : 0,
      boxShadow: isDragging ? "0 8px 24px rgba(0,0,0,0.15)" : "",
      transition: isDragging ? "none" : "transform 160ms ease, box-shadow 160ms ease",
      cursor: isDragging ? "grabbing" : "default"
    }
  }

  // Keyboard reordering support
  const onKeyReorder = (e: React.KeyboardEvent, index: number) => {
    if (!(e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown"))) return
    e.preventDefault()

    const dir = e.key === "ArrowUp" ? -1 : 1
    const to = clamp(index + dir, 0, incompleteSubtasks.length - 1)
    if (to === index) return

    const copy = incompleteSubtasks.slice()
    const [m] = copy.splice(index, 1)
    copy.splice(to, 0, m)

    // Update order field sequentially
    const reordered = copy.map((st, i) => ({ ...st, order: i }))

    // Merge with completed subtasks
    const completedList = subtasks.filter(st => st.completed)
    setSubtasks([...reordered, ...completedList])
  }

  const handleSubmit = async () => {
    if (!title.trim()) return

    setIsSubmitting(true)
    try {
      if (isEditMode && editingTaskId && onUpdate) {
        // Update existing task
        await onUpdate(editingTaskId, {
          title: title.trim(),
          description: description.trim(),
          priority,
          status: taskStatus,
          color,
          subtasks,
          links,
          mailAttachments,
          startDate: startDate ? new Date(startDate) : null,
          startTime: startTime || null,
          endDate: endDate ? new Date(endDate) : null,
          endTime: endTime || null,
          assignees,
          tags
        })
      } else {
        // Create new task
        await onCreate({
          title: title.trim(),
          description: description.trim(),
          priority,
          status: taskStatus,
          color,
          subtasks,
          links,
          mailAttachments,
          startDate: startDate ? new Date(startDate) : null,
          startTime: startTime || null,
          endDate: endDate ? new Date(endDate) : null,
          endTime: endTime || null,
          assignees,
          tags,
          projectId: selectedProjectId || undefined,
          pendingReminders: pendingReminders.length > 0
            ? pendingReminders.map((r) => ({ fireAt: r.fireAt }))
            : undefined
        })
      }
      // Reset form
      setEditingTaskId(null)
      setTitle("")
      setDescription("")
      setPriority("standard")
      setColor(null)
      setSubtasks([])
      setSubtaskInput("")
      setTags([])
      setTagInput("")
      setStartDate("")
      setStartTime("")
      setEndDate("")
      setEndTime("")
      setAssignees([])
      setLinks([])
      setLinkTitle("")
      setLinkUrl("")
      setSelectedProjectId(null)
      clearPendingReminders()
      onClose()
    } catch (error) {
      console.error(isEditMode ? "Failed to update task:" : "Failed to create task:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    if (!isSubmitting) {
      setEditingTaskId(null)
      setTitle("")
      setDescription("")
      setPriority("standard")
      setColor(null)
      setSubtasks([])
      setSubtaskInput("")
      setTags([])
      setTagInput("")
      setStartDate("")
      setStartTime("")
      setEndDate("")
      setEndTime("")
      setAssignees([])
      setLinks([])
      setLinkTitle("")
      setLinkUrl("")
      setSelectedProjectId(null)
      setCopiedLinkId(null)
      clearPendingReminders()
      onClose()
    }
  }

  // Calculate subtask progress
  const subtaskProgress = useMemo(() => {
    const total = subtasks.length || 1
    const done = subtasks.filter((st) => st.completed).length
    return { done, total, pct: Math.round((done / total) * 100) }
  }, [subtasks])

  return (
    <>
      <Drawer
        isOpen={open}
        isVisible={visible}
        onClose={handleClose}
        title={isEditMode ? "Edit Task" : "Create Task"}
        onSubmit={handleSubmit}
        submitLabel={isEditMode ? "Update Task" : "Create Task"}
        submitDisabled={!title.trim() || (projects && projects.length > 0 && !isEditMode && !selectedProjectId)}
        isSubmitting={isSubmitting}
      >
        <div className="space-y-6">
          {/* Title Input with Color Dot */}
          <div className="flex items-start gap-3">
            <CardColorDot id={color} size={40} />
            <div className="min-w-0 flex-1">
              <label className="block">
                <span className="text-sm font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                  Title
                  <span className="text-rose-500">*</span>
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="What needs to be done?"
                  className="w-full bg-white text-lg font-semibold text-slate-900 outline-none placeholder:text-slate-400 border-2 border-indigo-400 rounded-xl px-3 py-2 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()
                      handleSubmit()
                    }
                  }}
                />
              </label>
              <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                {subtasks.length > 0 && (
                  <>
                    <ProgressRing value={subtaskProgress.pct} size={16} />
                    <span>{subtaskProgress.done}/{subtasks.length} subtasks</span>
                    <span>•</span>
                  </>
                )}
                <span className="inline-flex items-center gap-1">
                  <CalendarMini />
                  {endDate || "No date"}
                </span>
              </div>
            </div>
          </div>

          {/* Project - only show if projects prop is provided (My Tasks view) */}
          {projects && !isEditMode && (
            <label className="block">
              <span className="text-sm font-medium text-slate-700 mb-1 flex items-center gap-1.5">
                Project
                <span className="text-rose-500">*</span>
              </span>
              <select
                value={selectedProjectId || ""}
                onChange={(e) => setSelectedProjectId(e.target.value || null)}
                className="w-full bg-white text-sm text-slate-900 outline-none border-2 border-indigo-400 rounded-xl px-3 py-2 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all"
                required
              >
                <option value="">Select a project...</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Description */}
          <label className="grid gap-1">
            <span className="text-sm font-medium text-slate-700">Description</span>
            <textarea
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add more context..."
              className="min-h-[104px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </label>

          {/* Subtasks Section */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <header className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-700 flex items-center gap-2">
                <ProgressRing value={subtaskProgress.pct} />
                Subtasks
              </h3>
              <span className="text-xs text-slate-500">{subtaskProgress.pct}%</span>
            </header>
            <ul ref={subtaskListRef} className="mt-2 space-y-2 select-none">
              {/* Incomplete subtasks */}
              {incompleteSubtasks.map((subtask, index) => {
                const isDragging = drag?.id === subtask.id

                return (
                  <li
                    key={subtask.id}
                    className={`group flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm will-change-transform ${isDragging ? "ring-2 ring-indigo-200" : ""
                      }`}
                    style={getSubtaskStyle(subtask.id, index)}
                  >
                    <input
                      type="checkbox"
                      checked={subtask.completed}
                      onChange={() => toggleSubtask(subtask.id)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
                    />
                    <input
                      value={subtask.title}
                      onChange={(e) =>
                        setSubtasks((prev) =>
                          prev.map((st) => (st.id === subtask.id ? { ...st, title: e.target.value } : st))
                        )
                      }
                      className={`flex-1 bg-transparent text-sm outline-none ${subtask.completed ? "line-through text-slate-400" : "text-slate-900"
                        }`}
                    />

                    {/* Drag handle (right side) */}
                    <button
                      type="button"
                      onPointerDown={(e) => startDrag(e, subtask.id, index)}
                      onKeyDown={(e) => onKeyReorder(e, index)}
                      aria-label="Drag to reorder. Hold Alt and use arrows to reorder with keyboard."
                      className="shrink-0 grid place-items-center h-7 w-7 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-600 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                        <circle cx="5" cy="7" r="1.5" />
                        <circle cx="12" cy="7" r="1.5" />
                        <circle cx="19" cy="7" r="1.5" />
                        <circle cx="5" cy="14" r="1.5" />
                        <circle cx="12" cy="14" r="1.5" />
                        <circle cx="19" cy="14" r="1.5" />
                      </svg>
                    </button>

                    <button
                      onClick={() => removeSubtask(subtask.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                      aria-label="Remove subtask"
                      type="button"
                    >
                      ×
                    </button>
                  </li>
                )
              })}

              {/* Completed label (if any completed) */}
              {subtasks.some(st => st.completed) && (
                <li className="text-xs text-slate-500 font-medium mt-6 mb-2 px-1">
                  Completed
                </li>
              )}

              {/* Completed subtasks */}
              {subtasks.filter(st => st.completed).map((subtask) => (
                <li
                  key={subtask.id}
                  className="group flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm animate-item-in"
                  style={{
                    transition: 'all 180ms cubic-bezier(0.2, 0.8, 0.2, 1)'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={subtask.completed}
                    onChange={() => toggleSubtask(subtask.id)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-400"
                  />
                  <input
                    value={subtask.title}
                    onChange={(e) =>
                      setSubtasks((prev) =>
                        prev.map((st) => (st.id === subtask.id ? { ...st, title: e.target.value } : st))
                      )
                    }
                    className={`flex-1 bg-transparent text-sm outline-none ${subtask.completed ? "line-through text-slate-400" : "text-slate-900"
                      }`}
                  />
                  <button
                    onClick={() => removeSubtask(subtask.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                    aria-label="Remove subtask"
                    type="button"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            {/* Add subtask */}
            <div className="mt-2 flex items-center gap-2">
              <input
                value={subtaskInput}
                onChange={(e) => setSubtaskInput(e.target.value)}
                placeholder="Add a subtask..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    addSubtask()
                  }
                }}
              />
              <button
                onClick={addSubtask}
                disabled={!subtaskInput.trim()}
                className="px-3 py-2 text-sm bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-d1"
                type="button"
              >
                Add
              </button>
            </div>
          </section>

          {/* Email Context Callout */}
          {isEditMode && mailAttachments.length > 0 && (() => {
            const attachment = mailAttachments[0]
            const capturer = members.find((m) => m.userId === task?.capturedBy)
            const capturerName = capturer
              ? (capturer.userId === userDoc?.uid ? "You" : (capturer.displayName || capturer.email || "Unknown"))
              : "Unknown"

            // Format received date
            const receivedDate = attachment.receivedAt?.toDate ? attachment.receivedAt.toDate() : null
            const receivedStr = receivedDate
              ? receivedDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
              " at " +
              receivedDate.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
              : "Unknown"

            // Format captured date
            const capturedDate = task?.capturedAt?.toDate ? task.capturedAt.toDate() : null
            const capturedStr = capturedDate
              ? capturedDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : "Unknown"

            return (
              <section className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50 p-4 shadow-sm">
                <div className="flex items-center gap-2 mb-3">
                  <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <h3 className="text-sm font-medium text-indigo-700">Captured from Email</h3>
                </div>

                {/* User context - if provided */}
                {task?.captureContext && (
                  <div className="mb-3">
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {task.captureContext}
                    </p>
                  </div>
                )}

                {/* Separator */}
                {task?.captureContext && (
                  <div className="border-t border-dashed border-indigo-300 my-3" />
                )}

                {/* Email metadata */}
                <div className="space-y-2 text-xs text-slate-600">
                  <div className="flex items-start gap-2">
                    <span className="font-medium text-slate-700">From:</span>
                    <span className="flex-1">{attachment.sender}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="font-medium text-slate-700">Received:</span>
                    <span className="flex-1">{receivedStr}</span>
                  </div>
                </div>

                {/* Gmail link */}
                <a
                  href={attachment.gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 hover:text-indigo-800 underline underline-offset-2 transition-colors duration-d1"
                >
                  View in Gmail
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>

                {/* Capture attribution */}
                <div className="mt-3 pt-3 border-t border-dashed border-indigo-200 text-xs text-slate-500">
                  Captured by {capturerName} on {capturedStr}
                </div>
              </section>
            )
          })()}

          {/* Priority and Status */}
          <div className="grid grid-cols-2 gap-4">
            <label className="grid gap-1">
              <span className="text-sm font-medium text-slate-700">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <option value="standard">Standard</option>
                <option value="priority">Priority</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>

            <label className="grid gap-1">
              <span className="text-sm font-medium text-slate-700">Status</span>
              <select
                value={taskStatus}
                onChange={(e) => setTaskStatus(e.target.value as TaskStatus)}
                disabled={!task && projects && projects.length > 0 && availableStatuses.length === 0}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
              >
                {availableStatuses.length === 0 ? (
                  <option value="">Select a project first</option>
                ) : (
                  availableStatuses.sort((a, b) => a.order - b.order).map((statusDef) => (
                    <option key={statusDef.id} value={statusDef.id}>
                      {statusDef.label}
                    </option>
                  ))
                )}
              </select>
            </label>
          </div>

          {/* Card Color */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-700">
                Card Color{" "}
                <span className="text-xs text-slate-500 font-normal">(Optional)</span>
              </h3>
              <button
                onClick={() => setColor(null)}
                className="text-xs text-slate-600 hover:text-slate-900 underline underline-offset-2"
                type="button"
              >
                Clear
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-3 justify-items-center">
              {COLOR_PALETTE.map((c) => (
                <ColorSwatch
                  key={c.id}
                  color={c}
                  active={color === c.id}
                  onPick={() => setColor(color === c.id ? null : c.id)}
                />
              ))}
            </div>
          </section>

          {/* Tags */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 className="text-sm font-medium text-slate-700">Tags</h3>
            <div className="mt-2 relative">
              <div className="flex items-center gap-2">
                <input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="Add a tag..."
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      if (showTagSuggestions && tagSuggestions.length > 0) {
                        addTag(tagSuggestions[0]) // Select first suggestion on Enter
                      } else {
                        addTag()
                      }
                    } else if (e.key === "Escape") {
                      setShowTagSuggestions(false)
                    }
                  }}
                  onFocus={() => {
                    if (tagInput.trim() && tagSuggestions.length > 0) {
                      setShowTagSuggestions(true)
                    }
                  }}
                  onBlur={() => {
                    // Delay to allow click on suggestions
                    setTimeout(() => setShowTagSuggestions(false), 200)
                  }}
                />
                <button
                  onClick={() => addTag()}
                  disabled={!tagInput.trim()}
                  className="px-3 py-2 text-sm bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-d1"
                  type="button"
                >
                  Add
                </button>
              </div>

              {/* Tag suggestions dropdown */}
              {showTagSuggestions && (
                <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-10 overflow-hidden">
                  {tagSuggestions.map((suggestion, index) => {
                    const tagColor = getTagColor(suggestion)
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        className={`w-full px-3 py-2 text-sm text-left hover:bg-slate-50 flex items-center gap-2 ${index === 0 ? 'bg-slate-50' : ''
                          }`}
                        onClick={() => addTag(suggestion)}
                      >
                        <span className={`inline-flex px-2 py-0.5 text-[11px] rounded-full ${tagColor.bg} ${tagColor.text} ring-1 ${tagColor.border}`}>
                          {suggestion}
                        </span>
                        <span className="text-slate-400 text-xs">Click to add</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const tagColor = getTagColor(tag)
                return (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full ${tagColor.bg} ${tagColor.text} ring-1 ${tagColor.border}`}
                  >
                    {tag}
                    <button
                      onClick={() => removeTag(tag)}
                      className="hover:opacity-80 transition-opacity"
                      type="button"
                      aria-label="Remove tag"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </span>
                )
              })}
            </div>
          </section>

          {/* Dates & Time Section */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <Disclosure>
              {({ open }) => (
                <>
                  <Disclosure.Button className="flex justify-between items-center w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl transition-colors duration-d1">
                    <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      Dates & Time
                      {(startDate || endDate) && (
                        <span className="text-xs text-indigo-600 font-normal">
                          {startDate || endDate ? "✓" : ""}
                        </span>
                      )}
                    </span>
                    <svg
                      className={`w-5 h-5 text-slate-500 transition-transform duration-d1 ${open ? "rotate-180" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </Disclosure.Button>
                  <Disclosure.Panel className="mt-2 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow duration-d1"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Start Time</label>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow duration-d1"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow duration-d1"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">End Time</label>
                        <input
                          type="time"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow duration-d1"
                        />
                      </div>
                    </div>
                    {/* Reminder info - shown when end date is set */}
                    {endDate && (
                      <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-start gap-2">
                          <svg className="w-4 h-4 text-slate-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                          </svg>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-slate-600">
                              <span className="font-medium">Reminders:</span> Email reminders will be sent at 8 AM on the day before, the day of, and the day after this due date.
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              Sent in your local time ({timezone}).{' '}
                              <span className="text-indigo-600">Change in Settings → Account.</span>
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </Disclosure.Panel>
                </>
              )}
            </Disclosure>
          </section>

          {/* Reminders Section - Hidden for completed tasks since reminders are deleted on completion */}
          {!isTaskCompleted && (
            <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <Disclosure>
                {({ open }) => {
                  const reminderCount = isEditMode ? existingReminders.length : pendingReminders.length
                  return (
                    <>
                      <Disclosure.Button className="flex justify-between items-center w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl transition-colors duration-d1">
                        <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                            />
                          </svg>
                          Reminders
                          {reminderCount > 0 && (
                            <span className="text-xs text-indigo-600 font-normal">
                              ({reminderCount})
                            </span>
                          )}
                        </span>
                        <svg
                          className={`w-5 h-5 text-slate-500 transition-transform duration-d1 ${open ? "rotate-180" : ""}`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </Disclosure.Button>
                      <Disclosure.Panel className="mt-2 space-y-3 px-1">
                        {/* Show existing reminders (edit mode) or pending reminders (create mode) */}
                        {isEditMode ? (
                          <>
                            <ReminderList
                              reminders={existingReminders}
                              onDeleteReminder={removeExistingReminder}
                              timezone={timezone}
                              isLoading={remindersLoading}
                            />
                            <ReminderPicker
                              timezone={timezone}
                              onAddReminder={addExistingReminder}
                              disabled={isSubmitting}
                              maxRemindersReached={existingMaxReached}
                            />
                          </>
                        ) : (
                          <>
                            {/* Pending reminders for new task */}
                            {pendingReminders.length > 0 && (
                              <div className="space-y-2 mb-3">
                                <p className="text-xs font-medium text-slate-600">Scheduled reminders:</p>
                                {pendingReminders.map((pending) => (
                                  <div
                                    key={pending.id}
                                    className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                                  >
                                    <span className="text-sm text-slate-700">
                                      🔔 {pending.fireAt.toLocaleString("en-US", {
                                        timeZone: timezone,
                                        month: "short",
                                        day: "numeric",
                                        hour: "numeric",
                                        minute: "2-digit",
                                        hour12: true,
                                      })}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => removePendingReminder(pending.id)}
                                      className="text-slate-400 hover:text-rose-500 transition-colors"
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <ReminderPicker
                              timezone={timezone}
                              onAddReminder={async (fireAt) => {
                                addPendingReminder(fireAt)
                              }}
                              disabled={isSubmitting}
                              maxRemindersReached={pendingMaxReached}
                            />
                          </>
                        )}
                      </Disclosure.Panel>
                    </>
                  )
                }}
              </Disclosure>
            </section>
          )}

          {/* Assignees Section */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <Disclosure>
              {({ open }) => (
                <>
                  <Disclosure.Button className="flex justify-between items-center w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl transition-colors duration-d1">
                    <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                        />
                      </svg>
                      Assignees
                      {assignees.length > 0 && (
                        <span className="text-xs text-indigo-600 font-normal">
                          ({assignees.length})
                        </span>
                      )}
                    </span>
                    <svg
                      className={`w-5 h-5 text-slate-500 transition-transform duration-d1 ${open ? "rotate-180" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </Disclosure.Button>
                  <Disclosure.Panel className="mt-2 space-y-3">
                    {/* Selected Assignees Display */}
                    {assignees.length > 0 && (
                      <div className="mb-3 pb-3 border-b border-slate-200">
                        <div className="text-xs font-medium text-slate-600 mb-2">Selected:</div>
                        <div className="flex flex-wrap gap-2">
                          {assignees.map((userId) => {
                            const member = members.find((m) => m.userId === userId)
                            if (!member) return null
                            return (
                              <div
                                key={userId}
                                className="inline-flex items-center gap-2 px-2 py-1.5 bg-indigo-50 border border-indigo-200 rounded-lg"
                              >
                                {member.photoURL ? (
                                  <img
                                    src={member.photoURL}
                                    alt={member.displayName || member.email || "User"}
                                    className="w-5 h-5 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center text-xs font-medium">
                                    {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <span className="text-xs font-medium text-slate-900">
                                  {getUserDisplayName(member)}
                                </span>
                                <button
                                  onClick={() => toggleAssignee(userId)}
                                  className="text-indigo-600 hover:text-indigo-800 transition-colors duration-d1"
                                  type="button"
                                >
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M6 18L18 6M6 6l12 12"
                                    />
                                  </svg>
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* All Members List */}
                    {members.length === 0 ? (
                      <div className="text-sm text-slate-500 py-2">
                        No workspace members available
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {members.map((member) => (
                          <label
                            key={member.userId}
                            className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors duration-d1"
                          >
                            <input
                              type="checkbox"
                              checked={assignees.includes(member.userId)}
                              onChange={() => toggleAssignee(member.userId)}
                              className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-400"
                            />
                            <div className="flex items-center gap-2 flex-1">
                              {member.photoURL ? (
                                <img
                                  src={member.photoURL}
                                  alt={member.displayName || member.email || "User"}
                                  className="w-6 h-6 rounded-full"
                                />
                              ) : (
                                <div className="w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center text-xs font-medium">
                                  {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {getUserDisplayName(member)}
                                </div>
                                {member.email && (
                                  <div className="text-xs text-slate-500 truncate">
                                    {member.email}
                                  </div>
                                )}
                              </div>
                              <span className={`text-xs px-2 py-0.5 rounded-full ring-1 whitespace-nowrap ${member.role === "owner"
                                ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
                                : member.role === "admin"
                                  ? "bg-amber-50 text-amber-700 ring-amber-200"
                                  : "bg-slate-50 text-slate-600 ring-slate-200"
                                }`}>
                                {member.role === "owner" ? "Owner" : member.role === "admin" ? "Admin" : "Member"}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </Disclosure.Panel>
                </>
              )}
            </Disclosure>
          </section>

          {/* Links Section (includes mail attachments) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <Disclosure>
              {({ open }) => {
                const totalLinks = links.length + mailAttachments.length
                return (
                  <>
                    <Disclosure.Button className="flex justify-between items-center w-full px-3 py-2 text-left hover:bg-slate-50 rounded-xl transition-colors duration-d1">
                      <span className="text-sm font-medium text-slate-700 flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                          />
                        </svg>
                        Links
                        {totalLinks > 0 && (
                          <span className="text-xs text-indigo-600 font-normal">
                            ({totalLinks})
                          </span>
                        )}
                      </span>
                      <svg
                        className={`w-5 h-5 text-slate-500 transition-transform duration-d1 ${open ? "rotate-180" : ""}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </Disclosure.Button>
                    <Disclosure.Panel className="mt-2 space-y-3">
                      <div className="space-y-2">
                        {/* Links and Mail Attachments list */}
                        {(links.length > 0 || mailAttachments.length > 0) && (
                          <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
                            {/* Regular links */}
                            {links.map((link) => (
                              <div
                                key={link.id}
                                className="flex items-start gap-2 p-3 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors duration-d1"
                              >
                                <svg className="w-4 h-4 mt-0.5 text-indigo-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                                  />
                                </svg>
                                <div className="flex-1 min-w-0">
                                  <div className="text-sm font-medium text-slate-900 mb-0.5 truncate">
                                    {link.title}
                                  </div>
                                  <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-indigo-600 hover:text-indigo-700 underline break-words transition-colors duration-d1"
                                  >
                                    {link.url}
                                  </a>
                                </div>
                                <div className="flex gap-1 flex-shrink-0">
                                  <button
                                    onClick={() => copyToClipboard(link.url, link.id)}
                                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors duration-d1"
                                    type="button"
                                    title={copiedLinkId === link.id ? "Copied!" : "Copy link"}
                                  >
                                    {copiedLinkId === link.id ? (
                                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M5 13l4 4L19 7"
                                        />
                                      </svg>
                                    ) : (
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                        />
                                      </svg>
                                    )}
                                  </button>
                                  <button
                                    onClick={() => removeLink(link.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors duration-d1"
                                    type="button"
                                    title="Remove link"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                      />
                                    </svg>
                                  </button>
                                </div>
                              </div>
                            ))}
                            {/* Mail attachment links */}
                            {mailAttachments.map((attachment) => (
                              <div
                                key={attachment.id}
                                className="flex items-start gap-2 p-3 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors duration-d1"
                              >
                                <svg className="w-4 h-4 mt-0.5 text-slate-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                  />
                                </svg>
                                <div className="flex-1 min-w-0">
                                  <a
                                    href={attachment.gmailUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-medium text-slate-900 mb-0.5 truncate block hover:text-indigo-600 hover:underline transition-colors duration-d1"
                                  >
                                    {attachment.subject}
                                  </a>
                                  <span className="text-xs text-slate-500">Gmail</span>
                                </div>
                                <button
                                  onClick={() => copyToClipboard(attachment.gmailUrl, attachment.id)}
                                  className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors duration-d1 flex-shrink-0"
                                  type="button"
                                  title={copiedLinkId === attachment.id ? "Copied!" : "Copy link"}
                                >
                                  {copiedLinkId === attachment.id ? (
                                    <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M5 13l4 4L19 7"
                                      />
                                    </svg>
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                                      />
                                    </svg>
                                  )}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        {/* Add link inputs */}
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={linkTitle}
                            onChange={(e) => setLinkTitle(e.target.value)}
                            placeholder="Link title (optional)"
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow duration-d1"
                          />
                          <div className="flex gap-2">
                            <input
                              type="url"
                              value={linkUrl}
                              onChange={(e) => setLinkUrl(e.target.value)}
                              placeholder="https://example.com"
                              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow duration-d1"
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault()
                                  addLink()
                                }
                              }}
                            />
                            <button
                              onClick={addLink}
                              disabled={!linkUrl.trim()}
                              className="px-3 py-2 text-sm bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-d1"
                              type="button"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </div>
                    </Disclosure.Panel>
                  </>
                )
              }}
            </Disclosure>
          </section>

          {/* Comments Section - Only show when editing an existing task */}
          {task && userDoc?.activeWorkspaceId && (
            <section className="mt-6">
              <CommentsSection
                taskId={task.id}
                projectId={task.projectId}
                workspaceId={userDoc.activeWorkspaceId}
              />
            </section>
          )}
        </div>
      </Drawer>
    </>
  )
}

/* ---------- Helper Components ---------- */

      function ProgressRing({value = 0, size = 14, stroke = 2}: {value ?: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
      const c = 2 * Math.PI * r
      const dash = `${(value / 100) * c} ${c}`
      return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="text-slate-200">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgb(79,70,229)"
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={dash}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      )
}

      function CardColorDot({id, size = 32}: {id: string | null; size?: number }) {
  // Hide circle when no color is selected
  if (!id) return null

  const colorStyle = COLOR_PALETTE.find((c) => c.id === id)?.style

      // If color ID doesn't match palette, hide it
      if (!colorStyle) return null

      return (
      <span
        className="rounded-full ring-2"
        style={{
          width: size,
          height: size,
          flexShrink: 0,
          ...colorStyle,
          animation: 'scaleIn 250ms cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}
      />
      )
}

      function ColorSwatch({
        color,
        active,
        onPick
      }: {
        color: {id: string; label: string; style: React.CSSProperties }
      active: boolean
  onPick: () => void
}) {
  return (
      <button
        onClick={onPick}
        className={`relative h-9 w-9 rounded-lg transition-all grid place-items-center ${active ? "ring-2 ring-slate-300 shadow-[0_2px_8px_rgba(0,0,0,0.12)]" : "ring-2 ring-slate-200 hover:ring-slate-300"
          }`}
        style={color.style}
        title={color.label}
        aria-label={`Set color ${color.label}`}
        type="button"
      >
        {active && (
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>
      )
}

      function CalendarMini() {
  return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 3v4M16 3v4M4 9h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      )
}
