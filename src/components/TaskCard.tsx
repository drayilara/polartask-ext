// TaskCard.tsx
import { useState } from "react"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjects } from "~/hooks/useProjects"
import { useToast } from "~/hooks/useToast"
import { moveTaskToProject } from "~/utils/db"
import { db } from "~/utils/firebase"
import { useShadowRoot } from "~/context/ShadowRootContext"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import type { TaskDoc, TaskPriority } from "~/utils/db"

type TaskCardProps = {
  task: TaskDoc
  onClick: () => void
  onDelete: (task: TaskDoc) => void
  onToggleComplete?: (task: TaskDoc) => void
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void
  cardRef?: (el: HTMLDivElement | null) => void
  isDragging?: boolean
  projectName?: string
  highlighted?: boolean
  isComplete: boolean
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
}

// PolarTask Design System: 3-Level Priority System
const priorityStyles: Record<TaskPriority, { bg: string; text: string; label: string; strip: string }> = {
  standard: { bg: "bg-slate-100", text: "text-slate-700", label: "Standard", strip: "bg-slate-300" },
  priority: { bg: "bg-amber-50", text: "text-amber-700", label: "Priority", strip: "bg-amber-500" },
  urgent: { bg: "bg-rose-50", text: "text-rose-700", label: "Urgent", strip: "bg-rose-400" }
}

// Migration: Map old priority values to new 3-level system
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

// PolarTask Design System: Card color backgrounds (subtle tints)
const cardColorStyles: Record<string, string> = {
  rose: "bg-rose-50",
  sky: "bg-sky-50",
  emerald: "bg-emerald-50",
  amber: "bg-amber-50",
  violet: "bg-violet-50",
  orange: "bg-orange-50"
}

export default function TaskCard({ task, onClick, onDelete, onToggleComplete, onPointerDown, cardRef, isDragging = false, projectName, highlighted = false, isComplete, inReadOnlyMode, onTriggerReadOnlyModal }: TaskCardProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()
  const shadowRoot = useShadowRoot()
  const priorityStyle = priorityStyles[migratePriority(task.priority)]

  // State for controlling "Move to" submenu
  const [moveToOpen, setMoveToOpen] = useState(false)

  // Filter out current project to get available projects to move to
  const availableProjects = projects.filter((p) => p.id !== task.projectId)

  const style = {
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

  // Format end date only
  const formatDate = (date: any) => {
    if (!date) return null
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    } catch {
      return null
    }
  }

  const endDateStr = formatDate(task.endDate)

  // Get card background color
  const cardBgColor = task.color ? cardColorStyles[task.color] || "bg-white" : "bg-white"

  const handleToggleComplete = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (onToggleComplete) {
      onToggleComplete(task)
    }
  }

  const handleMoveToProject = async (targetProjectId: string, targetProjectName: string) => {
    if (!userDoc?.activeWorkspaceId) return

    // Check read-only mode
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    try {
      await moveTaskToProject(
        db,
        userDoc.activeWorkspaceId,
        task.projectId,
        targetProjectId,
        task.id
      )
      showToast({
        type: "success",
        message: `Task moved to ${targetProjectName}`,
        duration: 3000
      })
    } catch (error) {
      console.error("Failed to move task:", error)
      showToast({
        type: "error",
        message: "Failed to move task. Please try again.",
        duration: 4000
      })
    }
  }

  return (
    <div
      ref={cardRef}
      style={style}
      onPointerDown={onPointerDown}
      onClick={onClick}
      data-task-id={task.id}
      className={`${cardBgColor} rounded-2xl p-3 border border-slate-200 ${
        highlighted ? 'shadow-lg shadow-indigo-500/50 animate-subtle-pulse' : 'shadow-elev-1'
      } hover:shadow-elev-2 transition-shadow duration-d1 ease-standard cursor-grab active:cursor-grabbing relative animate-card-in`}
    >
      {/* Header with Checkbox, Title and Menu */}
      <div className="flex items-center gap-2 mb-2">
        {/* Completion Checkbox */}
        {onToggleComplete && (
          <button
            onClick={handleToggleComplete}
            className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-all duration-d1 ${
              isComplete
                ? "bg-indigo-600 border-indigo-600"
                : "border-slate-300 hover:border-indigo-400"
            }`}
            title={isComplete ? "Mark as incomplete" : "Mark as complete"}
          >
            {isComplete && (
              <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        )}

        <div className="flex items-center gap-2 flex-1 min-w-0">
          <h4 className="font-medium text-slate-900 line-clamp-2 text-sm">
            {task.title}
          </h4>
          {projectName && (
            <span className="px-2 py-0.5 text-[11px] rounded-full bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 flex-shrink-0">
              {projectName}
            </span>
          )}
        </div>

        {/* Vertical Ellipse Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger
            className="p-1.5 rounded-lg hover:bg-slate-50 transition-colors duration-d1 cursor-pointer outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <svg className="w-4 h-4 text-slate-500" fill="currentColor" viewBox="0 0 16 16">
              <circle cx="8" cy="3" r="1.5" />
              <circle cx="8" cy="8" r="1.5" />
              <circle cx="8" cy="13" r="1.5" />
            </svg>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            align="end"
            className="w-40"
            container={shadowRoot?.querySelector('#pt-shadow-app') as HTMLElement}
          >
            {/* Move to submenu - only show if there are other projects */}
            {availableProjects.length > 0 && (
              <DropdownMenuSub open={moveToOpen} onOpenChange={setMoveToOpen}>
                <DropdownMenuSubTrigger className="flex items-center justify-between">
                  <span>Move to</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent
                  container={shadowRoot?.querySelector('#pt-shadow-app') as HTMLElement}
                >
                  {availableProjects.map((project) => (
                    <DropdownMenuItem
                      key={project.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleMoveToProject(project.id, project.name)
                      }}
                      className="cursor-pointer"
                    >
                      {project.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}

            {/* Delete option */}
            <DropdownMenuItem
              onMouseEnter={() => setMoveToOpen(false)}
              onClick={(e) => {
                e.stopPropagation()
                onDelete(task)
              }}
              className="text-rose-600 focus:text-rose-600 focus:bg-rose-50 data-[highlighted]:bg-rose-50 data-[highlighted]:text-rose-600 cursor-pointer"
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Description preview */}
      {task.description && (
        <p className="text-[12px] text-slate-600 mb-3 line-clamp-2">{task.description}</p>
      )}

      {/* Separator */}
      <div className="border-t border-dashed border-slate-300 mb-3" />

      {/* Consolidated Metadata Row */}
      <div className="flex items-center justify-between text-[12px]">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Priority badge */}
          <span className={`px-2 py-0.5 rounded-full text-[11px] ${priorityStyle.bg} ${priorityStyle.text} ring-1 ring-slate-200`}>
            {priorityStyle.label}
          </span>

          {/* End date */}
          {endDateStr && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                <rect x="4" y="5" width="16" height="15" rx="2" />
                <path strokeLinecap="round" d="M8 3v4M16 3v4M4 9h16" />
              </svg>
              {endDateStr}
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
            <button
              onClick={(e) => {
                e.stopPropagation()
                // Open first email attachment in Gmail
                if (task.mailAttachments[0]?.gmailUrl) {
                  window.open(task.mailAttachments[0].gmailUrl, '_blank')
                }
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600 hover:bg-indigo-50 hover:border-indigo-300 hover:text-indigo-700 transition-colors duration-d1 cursor-pointer"
              title="View email in Gmail"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              {task.mailAttachments.length}
            </button>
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

        {/* Assignees - right aligned */}
        {assigneeMembers.length > 0 && (
          <div className="flex -space-x-2 ml-auto">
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
                    className="w-6 h-6 rounded-full border-2 border-white object-cover ring-2 ring-slate-200"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[11px] font-medium border-2 border-white ring-2 ring-slate-200">
                    {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            ))}
            {assigneeMembers.length > 3 && (
              <div className="w-6 h-6 rounded-full bg-slate-400 text-white flex items-center justify-center text-[11px] font-medium border-2 border-white ring-2 ring-slate-200">
                +{assigneeMembers.length - 3}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
