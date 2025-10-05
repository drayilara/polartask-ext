// TaskCard.tsx
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { getTagColor } from "~/utils/tagColors"
import type { TaskDoc, TaskPriority } from "~/utils/db"

type TaskCardProps = {
  task: TaskDoc
  onClick: () => void
  onDelete: (task: TaskDoc) => void
}

const priorityStyles: Record<TaskPriority, { bg: string; text: string; label: string; border: string }> = {
  low: { bg: "bg-gray-100", text: "text-gray-700", label: "Low", border: "border-l-gray-400" },
  normal: { bg: "bg-blue-100", text: "text-blue-700", label: "Normal", border: "border-l-blue-500" },
  high: { bg: "bg-orange-100", text: "text-orange-700", label: "High", border: "border-l-orange-500" },
  urgent: { bg: "bg-red-100", text: "text-red-700", label: "Urgent", border: "border-l-red-500" }
}

// Card color backgrounds (10% opacity tints)
const cardColorStyles: Record<string, string> = {
  red: "bg-red-50",
  orange: "bg-orange-50",
  yellow: "bg-yellow-50",
  green: "bg-green-50",
  blue: "bg-blue-50",
  purple: "bg-purple-50",
  pink: "bg-pink-50",
  gray: "bg-gray-50"
}

export default function TaskCard({ task, onClick, onDelete }: TaskCardProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const priorityStyle = priorityStyles[task.priority]

  // Drag and drop
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: task.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transform ? undefined : transition, // Disable transition while card has any transform
    opacity: isDragging ? 0 : 1 // Completely hide while dragging
  }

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

  // Format dates
  const formatDate = (date: any) => {
    if (!date) return null
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    } catch {
      return null
    }
  }

  const startDateStr = formatDate(task.startDate)
  const endDateStr = formatDate(task.endDate)
  const dateRange =
    startDateStr && endDateStr
      ? `${startDateStr} - ${endDateStr}`
      : startDateStr || endDateStr

  // Get card background color
  const cardBgColor = task.color ? cardColorStyles[task.color] || "bg-white" : "bg-white"

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`${cardBgColor} rounded-lg p-4 border border-gray-200 border-l-4 ${priorityStyle.border} hover:shadow-md transition-all cursor-grab active:cursor-grabbing mb-3 relative`}
    >
      {/* Header with Title and Menu */}
      <div className="flex items-start justify-between mb-2 gap-2">
        <h4 className="font-medium text-gray-900 line-clamp-2 flex-1">
          {task.title}
        </h4>

        {/* Vertical Ellipse Menu */}
        <Menu as="div" className="relative flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <MenuButton className="p-1 rounded hover:bg-gray-100 transition-colors cursor-pointer">

            <svg className="w-5 h-5 text-gray-500" fill="currentColor" viewBox="0 0 16 16">
              <circle cx="8" cy="3" r="1.5" />
              <circle cx="8" cy="8" r="1.5" />
              <circle cx="8" cy="13" r="1.5" />
            </svg>
          </MenuButton>
          <MenuItems className="absolute right-0 mt-1 w-32 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10">
            <MenuItem>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete(task)
                }}
                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
              >
                Delete
              </button>
            </MenuItem>
          </MenuItems>
        </Menu>
      </div>

      {/* Description preview */}
      {task.description && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{task.description}</p>
      )}

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {task.tags.slice(0, 3).map((tag, idx) => {
            const tagColor = getTagColor(tag)
            return (
              <span
                key={idx}
                className={`px-2 py-0.5 text-xs rounded-full ${tagColor.bg} ${tagColor.text}`}
              >
                {tag}
              </span>
            )
          })}
          {task.tags.length > 3 && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600">
              +{task.tags.length - 3}
            </span>
          )}
        </div>
      )}

      {/* Bottom row: Priority, Subtasks, Date, Assignees */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          {/* Priority badge */}
          <span
            className={`px-2 py-1 rounded ${priorityStyle.bg} ${priorityStyle.text} font-medium`}
          >
            {priorityStyle.label}
          </span>

          {/* Subtask progress */}
          {hasSubtasks && (
            <span className="text-gray-600 flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              {completedSubtasks}/{totalSubtasks}
            </span>
          )}

          {/* Date range */}
          {dateRange && (
            <span className="text-gray-600 flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              {dateRange}
            </span>
          )}
        </div>

        {/* Assignees */}
        {assigneeMembers.length > 0 && (
          <div className="flex -space-x-2">
            {assigneeMembers.slice(0, 3).map((member, idx) => (
              <div
                key={idx}
                className="relative"
                title={getFirstName(member)}
              >
                {member.photoURL ? (
                  <img
                    src={member.photoURL}
                    alt={getFirstName(member)}
                    className="w-7 h-7 rounded-full border-2 border-white object-cover"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-purple-500 text-white flex items-center justify-center text-xs font-medium border-2 border-white">
                    {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            ))}
            {assigneeMembers.length > 3 && (
              <div className="w-7 h-7 rounded-full bg-gray-400 text-white flex items-center justify-center text-xs font-medium border-2 border-white">
                +{assigneeMembers.length - 3}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Links indicator */}
      {task.links.length > 0 && (
        <div className="mt-2 text-xs text-gray-500 flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
            />
          </svg>
          {task.links.length} link{task.links.length > 1 ? "s" : ""}
        </div>
      )}

      {/* Mail attachments indicator */}
      {task.mailAttachments.length > 0 && (
        <div className="mt-1 text-xs text-gray-500 flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          {task.mailAttachments.length} email{task.mailAttachments.length > 1 ? "s" : ""}
        </div>
      )}
    </div>
  )
}
