// CreateTaskModal.tsx
import { useState, useEffect } from "react"
import { Disclosure } from "@headlessui/react"
import Modal from "./Modal"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { getTagColor } from "~/utils/tagColors"
import type { TaskStatus, TaskPriority, SubtaskDoc, LinkDoc, MailAttachmentDoc, TaskDoc } from "~/utils/db"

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
}

type CreateTaskModalProps = {
  open: boolean
  status: TaskStatus
  task?: TaskDoc | null // Optional task for edit mode
  onClose: () => void
  onCreate: (data: TaskFormData) => Promise<void>
  onUpdate?: (taskId: string, data: Partial<TaskFormData>) => Promise<void>
}

export default function CreateTaskModal({
  open,
  status,
  task,
  onClose,
  onCreate,
  onUpdate
}: CreateTaskModalProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)

  // Store the task ID in state when editing
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const isEditMode = !!editingTaskId

  // Helper to get display name for user
  const getUserDisplayName = (member: any) => {
    // Check if this is the current user
    if (member.userId === userDoc?.uid) {
      return "Me"
    }
    // Extract first name from displayName or use email
    const fullName = member.displayName || member.email || member.userId
    const firstName = fullName.split(/\s+/)[0] // Split by whitespace and take first part
    // Capitalize first letter
    return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
  }

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<TaskPriority>("normal")
  const [color, setColor] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Subtasks state
  const [subtasks, setSubtasks] = useState<SubtaskDoc[]>([])
  const [subtaskInput, setSubtaskInput] = useState("")

  // Tags state
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState("")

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

  // Populate fields when task prop changes (edit mode)
  useEffect(() => {
    if (task) {
      setEditingTaskId(task.id)
      setTitle(task.title || "")
      setDescription(task.description || "")
      setPriority(task.priority || "normal")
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
    } else {
      // Reset to defaults for create mode
      setEditingTaskId(null)
      setTitle("")
      setDescription("")
      setPriority("normal")
      setColor(null)
      setSubtasks([])
      setTags([])
      setStartDate("")
      setStartTime("")
      setEndDate("")
      setEndTime("")
      setAssignees([])
      setLinks([])
      setMailAttachments([])
    }
  }, [task])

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

  const toggleSubtask = (id: string) => {
    setSubtasks(
      subtasks.map((st) => (st.id === id ? { ...st, completed: !st.completed } : st))
    )
  }

  // Tag handlers
  const addTag = () => {
    if (!tagInput.trim()) return
    const tag = tagInput.trim().toLowerCase()
    if (!tags.includes(tag)) {
      setTags([...tags, tag])
    }
    setTagInput("")
  }

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag))
  }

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
          status,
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
          status,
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
      }
      // Reset form
      setEditingTaskId(null)
      setTitle("")
      setDescription("")
      setPriority("normal")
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
      setPriority("normal")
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
      setCopiedLinkId(null)
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={handleClose} ariaLabel={isEditMode ? "Edit Task" : "Create Task"}>
      <div className="space-y-5">
        <h2 className="text-xl font-semibold text-gray-900">
          {isEditMode ? "Edit Task" : "Create New Task"}
        </h2>

        {/* 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Core Fields */}
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Task title"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    handleSubmit()
                  }
                }}
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add a description..."
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
              />
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Card Color */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Card Color (Optional)
              </label>
              <div className="flex gap-2 items-center">
                {["red", "orange", "yellow", "green", "blue", "purple", "pink", "gray"].map((colorOption) => (
                  <button
                    key={colorOption}
                    type="button"
                    onClick={() => setColor(color === colorOption ? null : colorOption)}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      color === colorOption ? "border-gray-900 scale-110" : "border-gray-300"
                    }`}
                    style={{
                      backgroundColor: {
                        red: "#fee2e2",
                        orange: "#ffedd5",
                        yellow: "#fef9c3",
                        green: "#dcfce7",
                        blue: "#dbeafe",
                        purple: "#f3e8ff",
                        pink: "#fce7f3",
                        gray: "#f3f4f6"
                      }[colorOption]
                    }}
                    title={colorOption}
                  />
                ))}
                {color && (
                  <button
                    type="button"
                    onClick={() => setColor(null)}
                    className="text-xs text-gray-500 hover:text-gray-700 underline ml-2"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Tags */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags
              </label>
              <div className="space-y-2">
                {/* Tags list */}
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {tags.map((tag) => {
                      const tagColor = getTagColor(tag)
                      return (
                        <span
                          key={tag}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-full ${tagColor.bg} ${tagColor.text}`}
                        >
                          {tag}
                          <button
                            onClick={() => removeTag(tag)}
                            className="hover:opacity-80"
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
                        </span>
                      )
                    })}
                  </div>
                )}
                {/* Add tag input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="Add a tag..."
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        addTag()
                      }
                    }}
                  />
                  <button
                    onClick={addTag}
                    disabled={!tagInput.trim()}
                    className="px-3 py-2 text-sm bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    type="button"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column - Subtasks */}
          <div className="space-y-4">
            {/* Subtasks */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Subtasks
              </label>
              <div className="space-y-2">
                {/* Subtasks list */}
                {subtasks.length > 0 && (
                  <div className="space-y-1 mb-2 max-h-64 overflow-y-auto border border-gray-200 rounded-lg p-2">
                    {subtasks.map((subtask) => (
                      <div
                        key={subtask.id}
                        className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={subtask.completed}
                          onChange={() => toggleSubtask(subtask.id)}
                          className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                        />
                        <span
                          className={`flex-1 text-sm ${
                            subtask.completed ? "line-through text-gray-400" : "text-gray-900"
                          }`}
                        >
                          {subtask.title}
                        </span>
                        <button
                          onClick={() => removeSubtask(subtask.id)}
                          className="text-gray-400 hover:text-red-600"
                          type="button"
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
                    ))}
                  </div>
                )}
                {/* Add subtask input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={subtaskInput}
                    onChange={(e) => setSubtaskInput(e.target.value)}
                    placeholder="Add a subtask..."
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                    className="px-3 py-2 text-sm bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    type="button"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Progressive Disclosure Sections */}
        <div className="space-y-2 border-t pt-4">
          {/* Dates & Time Section */}
          <Disclosure>
            {({ open }) => (
              <div className="border border-gray-200 rounded-lg">
                <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
                  <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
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
                      <span className="text-xs text-purple-600 font-normal">
                        {startDate || endDate ? "✓" : ""}
                      </span>
                    )}
                  </span>
                  <svg
                    className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Disclosure.Button>
                <Disclosure.Panel className="px-4 pb-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Start Time</label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">End Time</label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>
                </Disclosure.Panel>
              </div>
            )}
          </Disclosure>

          {/* Assignees Section */}
          <Disclosure>
            {({ open }) => (
              <div className="border border-gray-200 rounded-lg">
                <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
                  <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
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
                      <span className="text-xs text-purple-600 font-normal">
                        ({assignees.length})
                      </span>
                    )}
                  </span>
                  <svg
                    className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Disclosure.Button>
                <Disclosure.Panel className="px-4 pb-4">
                  {/* Selected Assignees Display */}
                  {assignees.length > 0 && (
                    <div className="mb-3 pb-3 border-b border-gray-200">
                      <div className="text-xs font-medium text-gray-600 mb-2">Selected:</div>
                      <div className="flex flex-wrap gap-2">
                        {assignees.map((userId) => {
                          const member = members.find((m) => m.userId === userId)
                          if (!member) return null
                          return (
                            <div
                              key={userId}
                              className="inline-flex items-center gap-2 px-2 py-1.5 bg-purple-50 border border-purple-200 rounded-lg"
                            >
                              {member.photoURL ? (
                                <img
                                  src={member.photoURL}
                                  alt={member.displayName || member.email || "User"}
                                  className="w-5 h-5 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-5 h-5 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">
                                  {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                                </div>
                              )}
                              <span className="text-xs font-medium text-gray-900">
                                {getUserDisplayName(member)}
                              </span>
                              <button
                                onClick={() => toggleAssignee(userId)}
                                className="text-purple-600 hover:text-purple-800"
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
                    <div className="text-sm text-gray-500 py-2">
                      No workspace members available
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {members.map((member) => (
                        <label
                          key={member.userId}
                          className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={assignees.includes(member.userId)}
                            onChange={() => toggleAssignee(member.userId)}
                            className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                          />
                          <div className="flex items-center gap-2 flex-1">
                            {member.photoURL ? (
                              <img
                                src={member.photoURL}
                                alt={member.displayName || member.email || "User"}
                                className="w-6 h-6 rounded-full"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium">
                                {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-gray-900 truncate">
                                {getUserDisplayName(member)}
                              </div>
                            </div>
                            {member.role === "owner" && (
                              <span className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded">
                                Owner
                              </span>
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </Disclosure.Panel>
              </div>
            )}
          </Disclosure>

          {/* Links Section */}
          <Disclosure>
            {({ open }) => (
              <div className="border border-gray-200 rounded-lg">
                <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
                  <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                      />
                    </svg>
                    Links
                    {links.length > 0 && (
                      <span className="text-xs text-purple-600 font-normal">
                        ({links.length})
                      </span>
                    )}
                  </span>
                  <svg
                    className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Disclosure.Button>
                <Disclosure.Panel className="px-4 pb-4">
                  <div className="space-y-2">
                    {/* Links list */}
                    {links.length > 0 && (
                      <div className="space-y-2 mb-3 max-h-48 overflow-y-auto">
                        {links.map((link) => (
                          <div
                            key={link.id}
                            className="flex items-start gap-2 p-3 border border-gray-200 rounded-lg hover:bg-gray-50"
                          >
                            <svg className="w-4 h-4 mt-0.5 text-purple-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                              />
                            </svg>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-gray-900 mb-0.5">
                                {link.title}
                              </div>
                              <a
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-purple-600 hover:text-purple-700 underline break-all"
                              >
                                {link.url}
                              </a>
                            </div>
                            <div className="flex gap-1 flex-shrink-0">
                              <button
                                onClick={() => copyToClipboard(link.url, link.id)}
                                className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded"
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
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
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
                      </div>
                    )}
                    {/* Add link inputs */}
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={linkTitle}
                        onChange={(e) => setLinkTitle(e.target.value)}
                        placeholder="Link title (optional)"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={linkUrl}
                          onChange={(e) => setLinkUrl(e.target.value)}
                          placeholder="https://example.com"
                          className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                          className="px-3 py-2 text-sm bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200 disabled:opacity-50 disabled:cursor-not-allowed"
                          type="button"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                </Disclosure.Panel>
              </div>
            )}
          </Disclosure>

          {/* Mail Attachments Section (Display Only) */}
          {mailAttachments.length > 0 && (
            <Disclosure>
              {({ open }) => (
                <div className="border border-gray-200 rounded-lg">
                  <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
                    <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                        />
                      </svg>
                      Mail Attachments ({mailAttachments.length})
                    </span>
                    <svg
                      className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </Disclosure.Button>
                  <Disclosure.Panel className="px-4 pb-4">
                    <div className="text-sm text-gray-500">
                      Mail attachments from Gmail integration will appear here
                    </div>
                  </Disclosure.Panel>
                </div>
              )}
            </Disclosure>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={handleClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-lg border hover:bg-gray-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!title.trim() || isSubmitting}
            className="px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (isEditMode ? "Updating..." : "Creating...") : (isEditMode ? "Update Task" : "Create Task")}
          </button>
        </div>
      </div>
    </Modal>
  )
}
