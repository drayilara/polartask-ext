import { useState, useMemo, useEffect, useRef } from "react"
import { ArrowUpDown, Trash2, ChevronDown, Check, X, Minus, Filter, Circle, UserPlus, Calendar, Flag, FolderInput } from "lucide-react"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { getTagColorByHash } from "~/utils/tagColors"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "~/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import { useShadowRoot } from "~/context/ShadowRootContext"
import ConfirmDialog from "./ConfirmDialog"
import type { TaskDoc, TaskPriority, StatusDefinition } from "~/utils/db"
import type { TagWithColor, TagColor } from "~/types/tags"

type SortColumn = "default" | "title" | "priority" | "dueDate" | "status"
type SortDirection = "asc" | "desc"
type CompletedPosition = "bottom" | "mixed"

type SortConfig = {
  column: SortColumn
  direction: SortDirection
  completedPosition: CompletedPosition
}

type QuickFilterState = {
  statuses: string[]      // Array of status IDs (empty = all)
  priorities: string[]    // Array of 'urgent' | 'priority' | 'standard'
  assignee: string[]      // Array of 'me' | 'unassigned' (can select both)
  dueDates: string[]      // Array of 'overdue' | 'today' | 'this-week' | 'no-date'
}

type BoardListViewProps = {
  tasks: TaskDoc[]
  statuses: StatusDefinition[]
  projectId: string
  workspaceId: string
  onTaskClick: (task: TaskDoc) => void
  onDeleteTask: (task: TaskDoc) => void
  completionStatusIds: string[]
  highlightedTaskId?: string | null
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
  availableTags?: TagWithColor[]
  // Bulk action props
  onBulkStatusChange?: (taskIds: string[], statusId: string) => Promise<void>
  onBulkDelete?: (taskIds: string[]) => Promise<void>
  onBulkPriorityChange?: (taskIds: string[], priority: TaskPriority) => Promise<void>
  onBulkAssign?: (taskIds: string[], assigneeIds: string[], action: 'add' | 'remove') => Promise<void>
  onBulkMove?: (taskIds: string[], targetProjectId: string) => Promise<void>
  projects?: Array<{ id: string; name: string }>
  members?: Array<{ userId: string; displayName?: string; email?: string; photoURL?: string; customPhotoURL?: string; role?: string }>
  // Inline quick action callbacks
  onToggleComplete?: (task: TaskDoc) => Promise<void>
  onStatusChange?: (taskId: string, statusId: string) => Promise<void>
  onAssigneeChange?: (taskId: string, assigneeIds: string[], action: 'add' | 'remove') => Promise<void>
  onDueDateChange?: (taskId: string, endDate: Date | null) => Promise<void>
}

// Priority order for sorting
const PRIORITY_ORDER: Record<TaskPriority, number> = {
  standard: 0,
  priority: 1,
  urgent: 2
}

// Migrate old priority values
const migratePriority = (priority: any): TaskPriority => {
  const map: Record<string, TaskPriority> = {
    low: "standard",
    normal: "standard",
    high: "priority",
    standard: "standard",
    priority: "priority",
    urgent: "urgent"
  }
  return map[priority] || "standard"
}

// Sort column labels
const SORT_COLUMN_LABELS: Record<SortColumn, string> = {
  default: "Default",
  title: "Title",
  priority: "Priority",
  dueDate: "Due date",
  status: "Status"
}

// Quick Actions Cell Component
type QuickActionsCellProps = {
  task: TaskDoc
  isHovered: boolean
  isComplete: boolean
  statuses: StatusDefinition[]
  members: Array<{ userId: string; displayName?: string; email?: string; photoURL?: string; customPhotoURL?: string; role?: string }>
  shadowRoot: ShadowRoot | null
  completionStatusIds: string[]
  onToggleComplete?: (task: TaskDoc) => Promise<void>
  onStatusChange?: (taskId: string, statusId: string) => Promise<void>
  onAssigneeChange?: (taskId: string, assigneeIds: string[], action: 'add' | 'remove') => Promise<void>
  onDueDateChange?: (taskId: string, endDate: Date | null) => Promise<void>
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
}

function QuickActionsCell({
  task,
  isHovered,
  isComplete,
  statuses,
  members,
  shadowRoot,
  completionStatusIds,
  onToggleComplete,
  onStatusChange,
  onAssigneeChange,
  onDueDateChange,
  inReadOnlyMode,
  onTriggerReadOnlyModal
}: QuickActionsCellProps) {
  // Format date for native input
  const formatDateForInput = (date: any): string => {
    if (!date) return ''
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      return d.toISOString().split('T')[0]
    } catch {
      return ''
    }
  }

  const handleAction = (action: () => void) => {
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }
    action()
  }

  // Quick reschedule options
  const getTomorrow = () => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    d.setHours(0, 0, 0, 0)
    return d
  }

  const getNextWeek = () => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    d.setHours(0, 0, 0, 0)
    return d
  }

  return (
    <div
      className={`flex items-center justify-end gap-0.5 transition-opacity duration-[120ms] ${
        isHovered ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Mark Complete Button - only show if project has completion states */}
      {completionStatusIds.length > 0 && (
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleAction(() => onToggleComplete?.(task))
                }}
                className={`p-1.5 rounded-lg transition-colors ${
                  isComplete
                    ? 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200'
                    : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
                }`}
              >
                <Check className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent container={shadowRoot} side="top">
              {isComplete ? 'Mark incomplete' : 'Mark complete'}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

      {/* Status Dropdown */}
      <DropdownMenu>
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <Circle className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent container={shadowRoot} side="top">
              Change status
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <DropdownMenuContent container={shadowRoot} align="end">
          <DropdownMenuLabel className="text-xs text-slate-500">Set status</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {statuses.map(status => (
            <DropdownMenuItem
              key={status.id}
              onClick={(e) => {
                e.stopPropagation()
                handleAction(() => onStatusChange?.(task.id, status.id))
              }}
              className={task.status === status.id ? 'bg-slate-100' : ''}
            >
              <span className={`w-2 h-2 rounded-full mr-2 ${
                status.isCompletionState ? 'bg-emerald-500' : 'bg-slate-400'
              }`} />
              {status.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Assign Dropdown */}
      <DropdownMenu>
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent container={shadowRoot} side="top">
              Assign
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <DropdownMenuContent container={shadowRoot} align="end" className="w-56 max-h-64 overflow-y-auto">
          <DropdownMenuLabel className="text-xs text-slate-500">Toggle assignee</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {members.map(member => {
            const isAssigned = task.assignees.includes(member.userId)
            return (
              <DropdownMenuItem
                key={member.userId}
                onClick={(e) => {
                  e.stopPropagation()
                  handleAction(() => onAssigneeChange?.(
                    task.id,
                    [member.userId],
                    isAssigned ? 'remove' : 'add'
                  ))
                }}
                onSelect={(e) => e.preventDefault()}
                className="flex items-center gap-2"
              >
                <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                  isAssigned
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'border-slate-300 bg-white'
                }`}>
                  {isAssigned && <Check className="w-3 h-3" />}
                </div>
                <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-xs overflow-hidden flex-shrink-0">
                  {(member.customPhotoURL || member.photoURL) ? (
                    <img src={member.customPhotoURL || member.photoURL} alt="" className="w-full h-full object-cover" />
                  ) : (
                    (member.displayName || member.email || '?').charAt(0).toUpperCase()
                  )}
                </div>
                <span className="flex-1 truncate">{member.displayName || member.email}</span>
                {member.isBoardOnly && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded font-medium flex-shrink-0">
                    Board only
                  </span>
                )}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Reschedule Dropdown */}
      <DropdownMenu>
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <Calendar className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent container={shadowRoot} side="top">
              Reschedule
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <DropdownMenuContent container={shadowRoot} align="end" className="w-48">
          <DropdownMenuLabel className="text-xs text-slate-500">Quick reschedule</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation()
              handleAction(() => onDueDateChange?.(task.id, getTomorrow()))
            }}
          >
            Tomorrow
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation()
              handleAction(() => onDueDateChange?.(task.id, getNextWeek()))
            }}
          >
            Next week
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <div className="px-2 py-2">
            <input
              type="date"
              defaultValue={formatDateForInput(task.endDate)}
              onChange={(e) => {
                e.stopPropagation()
                const dateStr = e.target.value
                handleAction(() => onDueDateChange?.(task.id, dateStr ? new Date(dateStr) : null))
              }}
              onClick={(e) => e.stopPropagation()}
              className="px-2 py-1.5 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-400 outline-none w-full"
            />
          </div>
          {task.endDate && (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation()
                handleAction(() => onDueDateChange?.(task.id, null))
              }}
              className="text-rose-600"
            >
              Remove due date
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export default function BoardListView({
  tasks,
  statuses,
  projectId,
  workspaceId,
  onTaskClick,
  onDeleteTask,
  completionStatusIds,
  highlightedTaskId,
  inReadOnlyMode,
  onTriggerReadOnlyModal,
  availableTags = [],
  onBulkStatusChange,
  onBulkDelete,
  onBulkPriorityChange,
  onBulkAssign,
  onBulkMove,
  projects = [],
  members: membersProp,
  onToggleComplete,
  onStatusChange,
  onAssigneeChange,
  onDueDateChange
}: BoardListViewProps) {
  const { userDoc } = useUser()
  const { members: workspaceMembers } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const members = membersProp || workspaceMembers
  const shadowRoot = useShadowRoot()

  // Sorting state with defaults
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    column: "default",
    direction: "asc",
    completedPosition: "bottom"
  })

  // Quick filter state
  const [quickFilters, setQuickFilters] = useState<QuickFilterState>({
    statuses: [],
    priorities: [],
    assignee: [],
    dueDates: []
  })

  // Toggle filter helper for multi-select
  const toggleFilter = (category: keyof QuickFilterState, value: string) => {
    setQuickFilters(prev => {
      const current = prev[category] as string[]
      const newValues = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value]
      return { ...prev, [category]: newValues }
    })
  }

  // Selection state for bulk operations
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set())

  // Hover state for inline quick actions
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null)

  // Bulk action states
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false)
  const [bulkActionLoading, setBulkActionLoading] = useState(false)

  // Ref for highlighted row scrolling
  const highlightedRowRef = useRef<HTMLTableRowElement>(null)

  // Scroll to highlighted task
  useEffect(() => {
    if (highlightedTaskId && highlightedRowRef.current) {
      highlightedRowRef.current.scrollIntoView({ behavior: "smooth", block: "center" })
    }
  }, [highlightedTaskId])

  // Sort tasks
  const sortedTasks = useMemo(() => {
    let sorted = [...tasks]

    // First: apply column sort
    if (sortConfig.column !== "default") {
      sorted.sort((a, b) => {
        switch (sortConfig.column) {
          case "title":
            return a.title.localeCompare(b.title)
          case "priority":
            const aPriority = PRIORITY_ORDER[migratePriority(a.priority)]
            const bPriority = PRIORITY_ORDER[migratePriority(b.priority)]
            return aPriority - bPriority
          case "dueDate":
            const aDate = a.endDate?.toMillis?.() ?? a.endDate?.getTime?.() ?? Infinity
            const bDate = b.endDate?.toMillis?.() ?? b.endDate?.getTime?.() ?? Infinity
            return aDate - bDate
          case "status":
            const aStatusOrder = statuses.findIndex(s => s.id === a.status)
            const bStatusOrder = statuses.findIndex(s => s.id === b.status)
            return aStatusOrder - bStatusOrder
          default:
            return 0
        }
      })
      if (sortConfig.direction === "desc") {
        sorted.reverse()
      }
    } else {
      // Default: sort by order field
      sorted.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    }

    // Second: group completed tasks if needed
    if (sortConfig.completedPosition === "bottom") {
      const incomplete = sorted.filter(t => !completionStatusIds.includes(t.status))
      const complete = sorted.filter(t => completionStatusIds.includes(t.status))
      sorted = [...incomplete, ...complete]
    }

    return sorted
  }, [tasks, sortConfig, completionStatusIds, statuses])

  // Apply quick filters to sorted tasks (OR logic within categories, AND across categories)
  const filteredAndSortedTasks = useMemo(() => {
    let result = sortedTasks

    // Status filter (OR logic - match ANY selected status)
    if (quickFilters.statuses.length > 0) {
      result = result.filter(t => {
        // Handle 'completed' as a special case
        if (quickFilters.statuses.includes('completed')) {
          if (completionStatusIds.includes(t.status)) return true
        }
        return quickFilters.statuses.includes(t.status)
      })
    }

    // Priority filter (OR logic)
    if (quickFilters.priorities.length > 0) {
      result = result.filter(t =>
        quickFilters.priorities.includes(migratePriority(t.priority))
      )
    }

    // Assignee filter (OR logic)
    if (quickFilters.assignee.length > 0) {
      result = result.filter(t => {
        if (quickFilters.assignee.includes('me') && t.assignees.includes(userDoc?.uid || '')) {
          return true
        }
        if (quickFilters.assignee.includes('unassigned') && t.assignees.length === 0) {
          return true
        }
        return false
      })
    }

    // Due date filter (OR logic)
    if (quickFilters.dueDates.length > 0) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const weekEnd = new Date(today)
      weekEnd.setDate(weekEnd.getDate() + 7)

      result = result.filter(t => {
        if (!t.endDate) {
          return quickFilters.dueDates.includes('no-date')
        }
        const dueDate = t.endDate.toDate()
        dueDate.setHours(0, 0, 0, 0)

        if (quickFilters.dueDates.includes('overdue') && dueDate < today) return true
        if (quickFilters.dueDates.includes('today') && dueDate.getTime() === today.getTime()) return true
        if (quickFilters.dueDates.includes('this-week') && dueDate >= today && dueDate <= weekEnd) return true
        return false
      })
    }

    return result
  }, [sortedTasks, quickFilters, completionStatusIds, userDoc?.uid])

  // Check if any quick filters are active
  const hasActiveQuickFilters =
    quickFilters.statuses.length > 0 ||
    quickFilters.priorities.length > 0 ||
    quickFilters.assignee.length > 0 ||
    quickFilters.dueDates.length > 0

  // Get selected tasks for computing assignment state
  const selectedTasks = useMemo(() =>
    tasks.filter(t => selectedTaskIds.has(t.id)),
    [tasks, selectedTaskIds]
  )

  // Compute assignment state for each member across selected tasks
  const getMemberAssignState = (memberId: string): 'all' | 'some' | 'none' => {
    if (selectedTasks.length === 0) return 'none'

    const assignedCount = selectedTasks.filter(t =>
      t.assignees.includes(memberId)
    ).length

    if (assignedCount === 0) return 'none'
    if (assignedCount === selectedTasks.length) return 'all'
    return 'some'
  }

  // Get assigned count for a member (for mixed state badge)
  const getMemberAssignedCount = (memberId: string): number => {
    return selectedTasks.filter(t => t.assignees.includes(memberId)).length
  }

  // Toggle task selection
  const toggleTaskSelection = (taskId: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev)
      if (next.has(taskId)) {
        next.delete(taskId)
      } else {
        next.add(taskId)
      }
      return next
    })
  }

  // Toggle all tasks selection
  const toggleAllSelection = () => {
    if (selectedTaskIds.size === filteredAndSortedTasks.length) {
      setSelectedTaskIds(new Set())
    } else {
      setSelectedTaskIds(new Set(filteredAndSortedTasks.map((t) => t.id)))
    }
  }

  // Get status by ID
  const getStatus = (statusId: string) => {
    return statuses.find((s) => s.id === statusId) || { id: statusId, label: statusId, order: 0, isCompletionState: false }
  }

  // Check if task is complete
  const isTaskComplete = (task: TaskDoc) => {
    return completionStatusIds.includes(task.status)
  }

  // Format date
  const formatDate = (date: any): string => {
    if (!date) return "—"
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    } catch {
      return "—"
    }
  }

  // Check if date is overdue
  const isOverdue = (date: any): boolean => {
    if (!date) return false
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      return d < today
    } catch {
      return false
    }
  }

  // Check if date is today
  const isToday = (date: any): boolean => {
    if (!date) return false
    try {
      const d = date.toDate ? date.toDate() : new Date(date)
      const today = new Date()
      return d.toDateString() === today.toDateString()
    } catch {
      return false
    }
  }

  // Get member info
  const getMember = (userId: string) => members.find((m) => m.userId === userId)

  // Get tag color - uses actual tag color or falls back to hash-based
  const getTagColor = (tagName: string): TagColor => {
    const normalized = tagName.toLowerCase().trim()
    const found = availableTags.find(t => t.name === normalized)
    if (found) return found.color
    return getTagColorByHash(normalized)
  }

  // Bulk action handlers
  const handleBulkStatusChange = async (statusId: string) => {
    if (!onBulkStatusChange || selectedTaskIds.size === 0) return
    setBulkActionLoading(true)
    try {
      await onBulkStatusChange(Array.from(selectedTaskIds), statusId)
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkPriorityChange = async (priority: TaskPriority) => {
    if (!onBulkPriorityChange || selectedTaskIds.size === 0) return
    setBulkActionLoading(true)
    try {
      await onBulkPriorityChange(Array.from(selectedTaskIds), priority)
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkAssign = async (assigneeId: string, action: 'add' | 'remove') => {
    if (!onBulkAssign || selectedTaskIds.size === 0) return
    setBulkActionLoading(true)
    try {
      await onBulkAssign(Array.from(selectedTaskIds), [assigneeId], action)
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  // Toggle assignee - doesn't clear selection so user can toggle multiple
  const handleToggleAssign = async (memberId: string, currentState: 'all' | 'some' | 'none') => {
    if (!onBulkAssign || selectedTaskIds.size === 0) return
    setBulkActionLoading(true)
    try {
      if (currentState === 'all') {
        // Remove from all selected tasks
        await onBulkAssign(Array.from(selectedTaskIds), [memberId], 'remove')
      } else {
        // Add to all selected tasks (covers 'some' and 'none')
        await onBulkAssign(Array.from(selectedTaskIds), [memberId], 'add')
      }
      // Don't clear selection - allow toggling multiple assignees
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkMove = async (targetProjectId: string) => {
    if (!onBulkMove || selectedTaskIds.size === 0) return
    setBulkActionLoading(true)
    try {
      await onBulkMove(Array.from(selectedTaskIds), targetProjectId)
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkDelete = async () => {
    if (!onBulkDelete || selectedTaskIds.size === 0) return
    setBulkActionLoading(true)
    try {
      await onBulkDelete(Array.from(selectedTaskIds))
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
      setShowBulkDeleteConfirm(false)
    }
  }

  // Check if bulk actions are available
  const hasBulkActions = onBulkStatusChange || onBulkDelete || onBulkPriorityChange || onBulkAssign || onBulkMove

  if (tasks.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-12">
        <div className="text-center">
          <p className="text-slate-500 text-sm">No tasks match your filters</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto px-6 pb-24">
      {/* Header bar with bulk actions or task count */}
      <div className="flex items-center justify-between mb-3">
        {selectedTaskIds.size > 0 && hasBulkActions ? (
          /* Bulk action toolbar */
          <div className="flex items-center gap-2">
            {/* Selection count + clear */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-indigo-600">
                <Check className="w-4 h-4 inline mr-1" />
                {selectedTaskIds.size} selected
              </span>
              <button
                onClick={() => setSelectedTaskIds(new Set())}
                className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-0.5"
              >
                <X className="w-3 h-3" />
                Clear
              </button>
            </div>

            <div className="h-4 w-px bg-slate-200 mx-1" />

            {/* Status dropdown */}
            {onBulkStatusChange && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    disabled={bulkActionLoading}
                    className="text-sm px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-1 disabled:opacity-50"
                  >
                    <Circle className="w-4 h-4" />
                    Status
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent container={shadowRoot}>
                  {statuses.map(status => (
                    <DropdownMenuItem
                      key={status.id}
                      onClick={() => handleBulkStatusChange(status.id)}
                    >
                      {status.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Priority dropdown */}
            {onBulkPriorityChange && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    disabled={bulkActionLoading}
                    className="text-sm px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-1 disabled:opacity-50"
                  >
                    <Flag className="w-4 h-4" />
                    Priority
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent container={shadowRoot}>
                  <DropdownMenuItem onClick={() => handleBulkPriorityChange('standard')}>
                    <span className="w-2 h-2 rounded-full bg-slate-300 mr-2" />
                    Standard
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleBulkPriorityChange('priority')}>
                    <span className="w-2 h-2 rounded-full bg-amber-500 mr-2" />
                    Priority
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleBulkPriorityChange('urgent')}>
                    <span className="w-2 h-2 rounded-full bg-rose-500 mr-2" />
                    Urgent
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Assign dropdown with toggle UX */}
            {onBulkAssign && members.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    disabled={bulkActionLoading}
                    className="text-sm px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-1 disabled:opacity-50"
                  >
                    <UserPlus className="w-4 h-4" />
                    Assign
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent container={shadowRoot} className="w-56 max-h-64 overflow-y-auto">
                  <DropdownMenuLabel className="text-xs text-slate-500">Toggle assignee</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {members.map(member => {
                    const state = getMemberAssignState(member.userId)
                    const assignedCount = getMemberAssignedCount(member.userId)
                    return (
                      <DropdownMenuItem
                        key={member.userId}
                        onClick={() => handleToggleAssign(member.userId, state)}
                        onSelect={(e) => e.preventDefault()}
                        className="flex items-center gap-2"
                      >
                        {/* State indicator checkbox */}
                        <div className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                          state === 'all'
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : state === 'some'
                              ? 'bg-indigo-100 border-indigo-300 text-indigo-600'
                              : 'border-slate-300 bg-white'
                        }`}>
                          {state === 'all' && <Check className="w-3 h-3" />}
                          {state === 'some' && <Minus className="w-3 h-3" />}
                        </div>

                        {/* Avatar */}
                        <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-xs overflow-hidden flex-shrink-0">
                          {(member.customPhotoURL || member.photoURL) ? (
                            <img src={member.customPhotoURL || member.photoURL} alt="" className="w-full h-full object-cover" />
                          ) : (
                            (member.displayName || member.email || '?').charAt(0).toUpperCase()
                          )}
                        </div>

                        {/* Name */}
                        <span className="flex-1 truncate">{member.displayName || member.email}</span>

                        {/* Board only badge */}
                        {member.isBoardOnly && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded font-medium flex-shrink-0">
                            Board only
                          </span>
                        )}

                        {/* Count badge for mixed state */}
                        {state === 'some' && (
                          <span className="text-xs text-slate-400 flex-shrink-0">
                            {assignedCount}/{selectedTasks.length}
                          </span>
                        )}
                      </DropdownMenuItem>
                    )
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Move to board dropdown */}
            {onBulkMove && projects.length > 1 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    disabled={bulkActionLoading}
                    className="text-sm px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-1 disabled:opacity-50"
                  >
                    <FolderInput className="w-4 h-4" />
                    Move
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent container={shadowRoot}>
                  <DropdownMenuLabel className="text-xs text-slate-500">Move to board</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {projects.filter(p => p.id !== projectId).map(project => (
                    <DropdownMenuItem
                      key={project.id}
                      onClick={() => handleBulkMove(project.id)}
                    >
                      {project.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Delete button */}
            {onBulkDelete && (
              <button
                onClick={() => setShowBulkDeleteConfirm(true)}
                disabled={bulkActionLoading}
                className="text-sm px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          /* Normal task count */
          <div className="text-sm text-slate-500">
            {tasks.length} task{tasks.length !== 1 ? "s" : ""}
          </div>
        )}

        {/* Filter and Sort buttons */}
        <div className="flex items-center gap-1">
          {/* Filter Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
                <Filter className="w-4 h-4" />
                Filter
                {hasActiveQuickFilters && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" container={shadowRoot} className="w-52 max-h-80 overflow-y-auto">
              {/* Status section */}
              <DropdownMenuLabel className="text-xs text-slate-500 font-medium">Status</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {statuses.filter(s => !s.isCompletionState).map(s => (
                <DropdownMenuCheckboxItem
                  key={s.id}
                  checked={quickFilters.statuses.includes(s.id)}
                  onCheckedChange={() => toggleFilter('statuses', s.id)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {s.label}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuCheckboxItem
                checked={quickFilters.statuses.includes('completed')}
                onCheckedChange={() => toggleFilter('statuses', 'completed')}
                onSelect={(e) => e.preventDefault()}
              >
                Completed
              </DropdownMenuCheckboxItem>

              {/* Priority section */}
              <DropdownMenuLabel className="text-xs text-slate-500 font-medium mt-2">Priority</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={quickFilters.priorities.includes('urgent')}
                onCheckedChange={() => toggleFilter('priorities', 'urgent')}
                onSelect={(e) => e.preventDefault()}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 mr-2" />
                Urgent
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={quickFilters.priorities.includes('priority')}
                onCheckedChange={() => toggleFilter('priorities', 'priority')}
                onSelect={(e) => e.preventDefault()}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 mr-2" />
                Priority
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={quickFilters.priorities.includes('standard')}
                onCheckedChange={() => toggleFilter('priorities', 'standard')}
                onSelect={(e) => e.preventDefault()}
              >
                <span className="w-2 h-2 rounded-full bg-slate-300 mr-2" />
                Standard
              </DropdownMenuCheckboxItem>

              {/* Assignee section */}
              <DropdownMenuLabel className="text-xs text-slate-500 font-medium mt-2">Assignee</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={quickFilters.assignee.includes('me')}
                onCheckedChange={() => toggleFilter('assignee', 'me')}
                onSelect={(e) => e.preventDefault()}
              >
                Assigned to me
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={quickFilters.assignee.includes('unassigned')}
                onCheckedChange={() => toggleFilter('assignee', 'unassigned')}
                onSelect={(e) => e.preventDefault()}
              >
                Unassigned
              </DropdownMenuCheckboxItem>

              {/* Due date section */}
              <DropdownMenuLabel className="text-xs text-slate-500 font-medium mt-2">Due date</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={quickFilters.dueDates.includes('overdue')}
                onCheckedChange={() => toggleFilter('dueDates', 'overdue')}
                onSelect={(e) => e.preventDefault()}
              >
                Overdue
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={quickFilters.dueDates.includes('today')}
                onCheckedChange={() => toggleFilter('dueDates', 'today')}
                onSelect={(e) => e.preventDefault()}
              >
                Due today
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={quickFilters.dueDates.includes('this-week')}
                onCheckedChange={() => toggleFilter('dueDates', 'this-week')}
                onSelect={(e) => e.preventDefault()}
              >
                Due this week
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={quickFilters.dueDates.includes('no-date')}
                onCheckedChange={() => toggleFilter('dueDates', 'no-date')}
                onSelect={(e) => e.preventDefault()}
              >
                No due date
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Sort Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">
                <ArrowUpDown className="w-4 h-4" />
                Sort
                {sortConfig.column !== "default" && (
                  <span className="text-xs text-indigo-600 font-medium">
                    • {SORT_COLUMN_LABELS[sortConfig.column]}
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>
          <DropdownMenuContent align="end" container={shadowRoot} className="w-52">
            {/* Sort by section */}
            <DropdownMenuLabel className="text-xs text-slate-500 font-medium">Sort by</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={sortConfig.column}
              onValueChange={(value) => setSortConfig(prev => ({ ...prev, column: value as SortColumn }))}
            >
              <DropdownMenuRadioItem value="default" onSelect={(e) => e.preventDefault()}>Default</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="title" onSelect={(e) => e.preventDefault()}>Title</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="priority" onSelect={(e) => e.preventDefault()}>Priority</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dueDate" onSelect={(e) => e.preventDefault()}>Due date</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="status" onSelect={(e) => e.preventDefault()}>Status</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>

            {/* Direction section */}
            <DropdownMenuLabel className="text-xs text-slate-500 font-medium mt-2">Direction</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={sortConfig.direction}
              onValueChange={(value) => setSortConfig(prev => ({ ...prev, direction: value as SortDirection }))}
            >
              <DropdownMenuRadioItem value="asc" onSelect={(e) => e.preventDefault()}>Ascending (A-Z)</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="desc" onSelect={(e) => e.preventDefault()}>Descending (Z-A)</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>

            {/* Completed tasks section */}
            <DropdownMenuLabel className="text-xs text-slate-500 font-medium mt-2">Completed tasks</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup
              value={sortConfig.completedPosition}
              onValueChange={(value) => setSortConfig(prev => ({ ...prev, completedPosition: value as CompletedPosition }))}
            >
              <DropdownMenuRadioItem value="bottom" onSelect={(e) => e.preventDefault()}>At bottom</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="mixed" onSelect={(e) => e.preventDefault()}>Mixed with others</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full">
          <thead className="border-b border-slate-100">
            <tr>
              {/* Checkbox column - select all */}
              <th className="w-12 px-4 py-3.5">
                <input
                  type="checkbox"
                  checked={selectedTaskIds.size === filteredAndSortedTasks.length && filteredAndSortedTasks.length > 0}
                  onChange={toggleAllSelection}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
              </th>
              {/* Title */}
              <th className="text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Title
              </th>
              {/* Status */}
              <th className="w-28 text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Status
              </th>
              {/* Priority */}
              <th className="w-28 text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Priority
              </th>
              {/* Due Date */}
              <th className="w-28 text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Due
              </th>
              {/* Assignees */}
              <th className="w-40 text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Assignees
              </th>
              {/* Tags */}
              <th className="min-w-[180px] text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Tags
              </th>
              {/* Quick Actions */}
              <th className="w-32 text-right px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filteredAndSortedTasks.map((task) => {
              const isComplete = isTaskComplete(task)
              const status = getStatus(task.status)
              const priority = migratePriority(task.priority)
              const isHighlighted = highlightedTaskId === task.id
              const isSelected = selectedTaskIds.has(task.id)

              return (
                <tr
                  key={task.id}
                  ref={isHighlighted ? highlightedRowRef : null}
                  data-task-id={task.id}
                  onClick={() => onTaskClick(task)}
                  onMouseEnter={() => setHoveredRowId(task.id)}
                  onMouseLeave={() => setHoveredRowId(null)}
                  className={`
                    cursor-pointer transition-colors duration-100
                    ${isSelected ? "bg-indigo-50/50" : "hover:bg-slate-50/70"}
                    ${isHighlighted ? "animate-[highlight-pulse_2s_ease-in-out]" : ""}
                    ${isComplete ? "opacity-60" : ""}
                  `}
                >
                  {/* Checkbox - selection */}
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        e.stopPropagation()
                        toggleTaskSelection(task.id)
                      }}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                  </td>
                  {/* Title - with ellipsis */}
                  <td className="px-4 py-3 max-w-[400px]">
                    <span
                      className={`text-sm font-medium block truncate ${
                        isComplete ? "text-slate-400 line-through" : "text-slate-800"
                      }`}
                      title={task.title}
                    >
                      {task.title}
                    </span>
                  </td>
                  {/* Status - plain text, no background */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`text-sm ${
                      status.isCompletionState ? "text-emerald-600" : "text-slate-600"
                    }`}>
                      {status.label}
                    </span>
                  </td>
                  {/* Priority - rounded badge */}
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                      priority === 'urgent'
                        ? 'bg-rose-100 text-rose-700'
                        : priority === 'priority'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                    }`}>
                      {priority === 'urgent' ? 'Urgent' : priority === 'priority' ? 'Priority' : 'Standard'}
                    </span>
                  </td>
                  {/* Due Date */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`text-sm ${
                      isOverdue(task.endDate) && !isComplete
                        ? "text-rose-600 font-medium"
                        : isToday(task.endDate)
                          ? "text-indigo-600 font-medium"
                          : "text-slate-500"
                    }`}>
                      {formatDate(task.endDate)}
                    </span>
                  </td>
                  {/* Assignees */}
                  <td className="px-4 py-3">
                    <TooltipProvider delayDuration={200}>
                      <div className="flex items-center -space-x-1.5">
                        {task.assignees.slice(0, 3).map((userId) => {
                          const member = getMember(userId)
                          if (!member) return null
                          const photoUrl = member.customPhotoURL || member.photoURL
                          const roleLabel = member.role === "owner" ? "Owner" : member.role === "admin" ? "Admin" : "Member"
                          return (
                            <Tooltip key={userId}>
                              <TooltipTrigger asChild>
                                <div
                                  className="w-6 h-6 rounded-full ring-2 ring-white bg-slate-100 flex items-center justify-center text-xs font-medium text-slate-600 overflow-hidden cursor-pointer"
                                >
                                  {photoUrl ? (
                                    <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    (member.displayName || member.email || "?").charAt(0).toUpperCase()
                                  )}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent
                                side="top"
                                container={shadowRoot}
                                className="p-0 overflow-hidden"
                              >
                                <div className="px-3 py-2.5 bg-white">
                                  <div className="flex items-start gap-3">
                                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-sm font-medium text-slate-600 overflow-hidden flex-shrink-0">
                                      {photoUrl ? (
                                        <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                                      ) : (
                                        (member.displayName || member.email || "?").charAt(0).toUpperCase()
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-semibold text-slate-800">
                                          {member.displayName || "No name"}
                                        </span>
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
                                          member.role === "owner"
                                            ? "bg-indigo-100 text-indigo-700"
                                            : member.role === "admin"
                                              ? "bg-indigo-100 text-indigo-700"
                                              : "bg-slate-100 text-slate-600"
                                        }`}>
                                          {roleLabel}
                                        </span>
                                      </div>
                                      <p className="text-sm text-slate-500 mt-0.5">
                                        {member.email}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          )
                        })}
                        {task.assignees.length > 3 && (
                          <div className="w-6 h-6 rounded-full ring-2 ring-white bg-slate-200 flex items-center justify-center text-xs font-medium text-slate-600">
                            +{task.assignees.length - 3}
                          </div>
                        )}
                      </div>
                    </TooltipProvider>
                  </td>
                  {/* Tags */}
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {task.tags.slice(0, 3).map((tag) => {
                        const color = getTagColor(tag)
                        return (
                          <span
                            key={tag}
                            className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium"
                            style={{
                              backgroundColor: color.bgHex,
                              color: color.textHex
                            }}
                          >
                            {tag}
                          </span>
                        )
                      })}
                      {task.tags.length > 3 && (
                        <span className="text-xs text-slate-400">+{task.tags.length - 3}</span>
                      )}
                    </div>
                  </td>
                  {/* Quick Actions */}
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <QuickActionsCell
                      task={task}
                      isHovered={hoveredRowId === task.id}
                      isComplete={isComplete}
                      statuses={statuses}
                      members={members}
                      shadowRoot={shadowRoot}
                      completionStatusIds={completionStatusIds}
                      onToggleComplete={onToggleComplete}
                      onStatusChange={onStatusChange}
                      onAssigneeChange={onAssigneeChange}
                      onDueDateChange={onDueDateChange}
                      inReadOnlyMode={inReadOnlyMode}
                      onTriggerReadOnlyModal={onTriggerReadOnlyModal}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* CSS for highlight animation */}
      <style>{`
        @keyframes highlight-pulse {
          0%, 100% { background-color: transparent; }
          50% { background-color: rgba(99, 102, 241, 0.1); }
        }
      `}</style>

      {/* Bulk delete confirmation dialog */}
      <ConfirmDialog
        open={showBulkDeleteConfirm}
        onClose={() => setShowBulkDeleteConfirm(false)}
        onConfirm={handleBulkDelete}
        title="Delete tasks"
        description={`Are you sure you want to delete ${selectedTaskIds.size} task${selectedTaskIds.size !== 1 ? 's' : ''}? This cannot be undone.`}
        confirmText="Delete"
      />
    </div>
  )
}
