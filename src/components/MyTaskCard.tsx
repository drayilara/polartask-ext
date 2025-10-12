// MyTaskCard.tsx
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjects } from "~/hooks/useProjects"
import type { TaskDoc, TaskStatus } from "~/utils/db"

type MyTaskCardProps = {
  task: TaskDoc
  onClick: () => void
  onDelete: (task: TaskDoc) => void
  onToggleComplete?: (task: TaskDoc) => void
}

// PolarTask Design System: Status styles
const statusStyles: Record<TaskStatus, { bg: string; text: string; label: string }> = {
  not_started: { bg: "bg-slate-100", text: "text-slate-700", label: "Not Started" },
  in_progress: { bg: "bg-indigo-50", text: "text-indigo-700", label: "In Progress" },
  done: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Done" }
}

// PolarTask Design System: Card color backgrounds (subtle tints)
const cardColorStyles: Record<string, string> = {
  rose: "bg-rose-50",
  sky: "bg-sky-50",
  emerald: "bg-emerald-50"
}

export default function MyTaskCard({ task, onClick, onDelete, onToggleComplete }: MyTaskCardProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)

  const statusStyle = statusStyles[task.status]

  // Get card background color
  const cardBgColor = task.color ? cardColorStyles[task.color] || "bg-white" : "bg-white"

  // Find project for this task
  const project = projects.find((p) => p.id === task.projectId)

  // Get member data for assignees
  const assigneeMembers = task.assignees
    .map((userId) => members.find((m) => m.userId === userId))
    .filter(Boolean)

  // Helper to get first name
  const getFirstName = (member: any) => {
    if (member.userId === userDoc?.uid) {
      return "Me"
    }
    const fullName = member.displayName || member.email || member.userId
    const firstName = fullName.split(/\s+/)[0]
    return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
  }

  // Calculate subtask progress
  const completedSubtasks = task.subtasks.filter((st) => st.completed).length
  const totalSubtasks = task.subtasks.length
  const hasSubtasks = totalSubtasks > 0

  // Format date with time if available
  const formatDate = (date: any, time: string | null) => {
    if (!date) return null
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      let dateStr = d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
      if (time) {
        dateStr += ` at ${time}`
      }
      return dateStr
    } catch {
      return null
    }
  }

  const dueDateStr = formatDate(task.endDate, task.endTime)

  // Check if overdue
  const isOverdue = task.endDate && task.status !== "done" && (() => {
    const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    dueDate.setHours(0, 0, 0, 0)
    return dueDate < today
  })()

  const handleToggleComplete = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (onToggleComplete) {
      onToggleComplete(task)
    }
  }

  return (
    <div
      onClick={onClick}
      className={`${cardBgColor} rounded-2xl p-3 border border-slate-200 shadow-elev-1 hover:shadow-elev-2 transition-shadow duration-d1 ease-standard cursor-pointer mb-2 animate-item-in`}
    >
      {/* Main content row */}
      <div className="flex items-start gap-3">
        {/* Completion Checkbox */}
        {onToggleComplete && (
          <button
            onClick={handleToggleComplete}
            className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-all duration-d1 ${
              task.status === "done"
                ? "bg-indigo-600 border-indigo-600"
                : "border-slate-300 hover:border-indigo-400"
            }`}
            title={task.status === "done" ? "Mark as incomplete" : "Mark as complete"}
          >
            {task.status === "done" && (
              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        )}

        {/* Task info - main column */}
        <div className="flex-1 min-w-0">
          {/* Top row: Title with inline project badge */}
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-medium text-slate-900 text-sm">
              {task.title}
            </h4>
            {/* Project badge - adjacent to title */}
            {project && (
              <span className="px-2 py-0.5 text-[11px] rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200">
                {project.name}
              </span>
            )}
          </div>

          {/* Description preview */}
          {task.description && (
            <p className="text-[12px] text-slate-600 mt-0.5 mb-3 line-clamp-1">{task.description}</p>
          )}

          {/* Separator */}
          <div className="border-t border-dashed border-slate-300 mb-3" />

          {/* Consolidated Metadata Row */}
          <div className="flex items-center gap-2 flex-wrap text-[12px]">
            {/* Status badge */}
            <span className={`px-2 py-0.5 rounded-full text-[11px] ${statusStyle.bg} ${statusStyle.text} ring-1 ring-slate-200`}>
              {statusStyle.label}
            </span>

            {/* Due date */}
            {dueDateStr && (
              <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 ${isOverdue ? "border-rose-300 bg-rose-50 text-rose-700" : "border-slate-200 bg-white text-slate-600"}`}>
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                  <rect x="4" y="5" width="16" height="15" rx="2" />
                  <path strokeLinecap="round" d="M8 3v4M16 3v4M4 9h16" />
                </svg>
                {dueDateStr}
                {isOverdue && " (!)"}
              </span>
            )}

            {/* Subtask progress */}
            {hasSubtasks && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
                {completedSubtasks}/{totalSubtasks}
              </span>
            )}

            {/* Links */}
            {task.links.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                  />
                </svg>
                {task.links.length}
              </span>
            )}

            {/* Mail attachments */}
            {task.mailAttachments.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                  <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                {task.mailAttachments.length}
              </span>
            )}

            {/* Tags counter */}
            {task.tags.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                  />
                </svg>
                {task.tags.length} {task.tags.length === 1 ? 'tag' : 'tags'}
              </span>
            )}
          </div>
        </div>

        {/* Right side: Assignees and menu */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Assignees */}
          {assigneeMembers.length > 0 && (
            <div className="flex -space-x-2">
              {assigneeMembers.slice(0, 2).map((member, idx) => (
                <div
                  key={idx}
                  className="relative"
                  title={getFirstName(member)}
                >
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={getFirstName(member)}
                      className="w-6 h-6 rounded-full border-2 border-white object-cover ring-2 ring-slate-200"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[11px] font-medium border-2 border-white ring-2 ring-slate-200">
                      {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              ))}
              {assigneeMembers.length > 2 && (
                <div className="w-6 h-6 rounded-full bg-slate-400 text-white flex items-center justify-center text-[11px] font-medium border-2 border-white ring-2 ring-slate-200">
                  +{assigneeMembers.length - 2}
                </div>
              )}
            </div>
          )}

          {/* Menu */}
          <Menu as="div" className="relative" onClick={(e) => e.stopPropagation()}>
            <MenuButton className="p-1.5 rounded-lg hover:bg-slate-50 transition-colors duration-d1 cursor-pointer">
              <svg className="w-4 h-4 text-slate-500" fill="currentColor" viewBox="0 0 16 16">
                <circle cx="8" cy="3" r="1.5" />
                <circle cx="8" cy="8" r="1.5" />
                <circle cx="8" cy="13" r="1.5" />
              </svg>
            </MenuButton>
            <MenuItems className="absolute right-0 mt-1 w-32 bg-white rounded-xl shadow-elev-2 border border-slate-200 py-1 z-10">
              <MenuItem>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(task)
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-rose-600 hover:bg-slate-50 rounded-lg transition-colors duration-d1"
                >
                  Delete
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </div>
    </div>
  )
}
