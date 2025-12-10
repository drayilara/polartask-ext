// TaskCard.tsx
import { useState } from "react"
import { useUser } from "~/hooks/useUser"
import { useCombinedMembers } from "~/hooks/useCombinedMembers"
import { useProjects } from "~/hooks/useProjects"
import { useCombinedTags } from "~/hooks/useCombinedTags"
import { useToast } from "~/hooks/useToast"
import { moveTaskToProject } from "~/utils/db"
import { db } from "~/utils/firebase"
import { useShadowRoot } from "~/context/ShadowRootContext"
import { getTagColorByHash } from "~/utils/tagColors"
import RichTextDisplay from "./RichTextDisplay"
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

// Extract first image URL from HTML content
function getFirstImageFromHtml(html: string | undefined | null): string | null {
  if (!html) return null
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/)
  return match ? match[1] : null
}

export default function TaskCard({ task, onClick, onDelete, onToggleComplete, onPointerDown, cardRef, isDragging = false, projectName, highlighted = false, isComplete, inReadOnlyMode, onTriggerReadOnlyModal }: TaskCardProps) {
  const { userDoc } = useUser()
  const { members } = useCombinedMembers(userDoc?.activeWorkspaceId, task.projectId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)
  const { allTags } = useCombinedTags(userDoc?.activeWorkspaceId, task.projectId)
  const { showToast } = useToast()
  const shadowRoot = useShadowRoot()
  const priorityStyle = priorityStyles[migratePriority(task.priority)]

  // Get color for a tag - check combined tags (workspace + project), then fallback to hash
  const getTagColor = (tagName: string) => {
    const normalized = tagName.toLowerCase().trim()
    const found = allTags.find(t => t.name === normalized)
    return found?.color || getTagColorByHash(normalized)
  }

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

  // Get first image from description for preview
  const firstDescriptionImage = getFirstImageFromHtml(task.descriptionHtml)

  // Get image assets (filter assets to only images, max 2)
  const imageAssetUrls = (task.assets || [])
    .filter(a => a.type.startsWith('image/'))
    .slice(0, 2)
    .map(a => a.url)

  // Combine: description image first, then asset images, max 3 total
  const previewImages: string[] = []
  if (firstDescriptionImage) {
    previewImages.push(firstDescriptionImage)
  }
  previewImages.push(...imageAssetUrls.slice(0, 3 - previewImages.length))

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

      {/* Image previews (description + assets, max 3) */}
      {previewImages.length > 0 && (
        <div className={`mb-2 -mx-1 ${
          previewImages.length === 1 ? '' :
          previewImages.length === 2 ? 'grid grid-cols-2 gap-1' :
          'grid grid-cols-3 gap-1'
        }`}>
          {previewImages.map((url, index) => (
            <img
              key={index}
              src={url}
              alt={`Preview ${index + 1}`}
              className="w-full h-24 object-cover rounded-lg"
            />
          ))}
        </div>
      )}

      {/* Description preview (text only, images handled above) */}
      {(task.descriptionHtml || task.description) && (
        <RichTextDisplay
          html={task.descriptionHtml}
          plainText={task.description}
          className="text-[12px] text-slate-600 mb-3"
          lineClamp={2}
          stripImages={true}
        />
      )}

      {/* Separator */}
      <div className="border-t border-dashed border-slate-300 mb-3" />

      {/* Consolidated Metadata Row */}
      <div className="flex items-center justify-between text-[12px] gap-3">
        <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
          {/* Priority badge */}
          <span className={`px-2 py-0.5 rounded-full text-[11px] ${priorityStyle.bg} ${priorityStyle.text} ring-1 ring-slate-200`}>
            {priorityStyle.label}
          </span>

          {/* End date */}
          {endDateStr && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-700">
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

          {/* Stacked tags (max 2 visible) */}
          {task.tags.length > 0 && (
            <div className="flex items-center gap-1">
              {task.tags.slice(0, 2).map((tag) => {
                const color = getTagColor(tag)
                return (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] border"
                    style={{
                      backgroundColor: color.bgHex,
                      color: color.textHex,
                      borderColor: color.borderHex
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: color.hex }}
                    />
                    {tag}
                  </span>
                )
              })}
              {task.tags.length > 2 && (
                <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-medium ring-1 ring-slate-200">
                  +{task.tags.length - 2}
                </span>
              )}
            </div>
          )}

          {/* Attachments counter */}
          {task.attachmentCount && task.attachmentCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-600">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                />
              </svg>
              {task.attachmentCount}
            </span>
          )}

          {/* Comment count */}
          {task.commentCount && task.commentCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-700">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              {task.commentCount}
            </span>
          )}
        </div>

        {/* Assignees - right aligned */}
        {assigneeMembers.length > 0 && (
          <div className="flex -space-x-2 flex-shrink-0">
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
                    className="w-6 h-6 rounded-full border-2 border-white object-cover ring-1 ring-slate-200"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[11px] font-medium border-2 border-white ring-1 ring-slate-200">
                    {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            ))}
            {assigneeMembers.length > 2 && (
              <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-[10px] font-medium border-2 border-white ring-1 ring-slate-200">
                +{assigneeMembers.length - 2}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
