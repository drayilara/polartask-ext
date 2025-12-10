// MyTasksListView.tsx - Flat list view for My Tasks (like BoardListView)
import { useState, useMemo, useEffect, useRef } from "react"
import { ChevronDown, X, Calendar, ArrowUpDown, Trash2, Filter, Check, FolderInput, Flag } from "lucide-react"
import { useUser } from "~/hooks/useUser"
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
import { DEFAULT_STATUSES, type TaskDoc, type TaskPriority, type ProjectDoc } from "~/utils/db"
import type { TagWithColor, TagColor } from "~/types/tags"

type SortColumn = "default" | "title" | "priority" | "dueDate" | "project"
type SortDirection = "asc" | "desc"

type SortConfig = {
  column: SortColumn
  direction: SortDirection
}

type QuickFilterState = {
  priorities: string[]    // Array of 'urgent' | 'priority' | 'standard'
  dueDates: string[]      // Array of 'overdue' | 'today' | 'this-week' | 'no-date'
  projects: string[]      // Array of project IDs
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
  project: "Board"
}

type MyTasksListViewProps = {
  tasks: TaskDoc[]
  projects: ProjectDoc[]
  members: Array<{ userId: string; displayName?: string; email?: string; photoURL?: string; customPhotoURL?: string; role?: string }>
  onTaskClick: (task: TaskDoc) => void
  onDeleteTask: (task: TaskDoc) => void
  onReschedule: (task: TaskDoc, newDate: Date | null) => void
  onPriorityChange: (task: TaskDoc, priority: TaskPriority) => void
  onToggleComplete?: (task: TaskDoc) => void
  onBulkMove?: (tasks: TaskDoc[], targetProjectId: string) => Promise<void>
  highlightedTaskId?: string | null
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
  availableTags?: TagWithColor[]
}

// Quick Actions Cell Component - Complete (conditional) + Reschedule
type QuickActionsCellProps = {
  task: TaskDoc
  isHovered: boolean
  shadowRoot: ShadowRoot | null
  onReschedule: (task: TaskDoc, newDate: Date | null) => void
  onToggleComplete?: (task: TaskDoc) => void
  taskHasCompletionState: boolean
  isTaskComplete: boolean
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
}

function QuickActionsCell({
  task,
  isHovered,
  shadowRoot,
  onReschedule,
  onToggleComplete,
  taskHasCompletionState,
  isTaskComplete,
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
      {/* Complete Button - only if project has completion state */}
      {taskHasCompletionState && onToggleComplete && (
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleAction(() => onToggleComplete(task))
                }}
                className={`p-1.5 rounded-lg transition-colors ${
                  isTaskComplete
                    ? 'bg-emerald-100 text-emerald-600 hover:bg-emerald-200'
                    : 'hover:bg-slate-100 text-slate-400 hover:text-slate-600'
                }`}
              >
                <Check className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent container={shadowRoot} side="top">
              {isTaskComplete ? 'Mark incomplete' : 'Mark complete'}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}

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
              handleAction(() => onReschedule(task, getTomorrow()))
            }}
          >
            Tomorrow
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation()
              handleAction(() => onReschedule(task, getNextWeek()))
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
                handleAction(() => onReschedule(task, dateStr ? new Date(dateStr) : null))
              }}
              onClick={(e) => e.stopPropagation()}
              className="px-2 py-1.5 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-400 outline-none w-full"
            />
          </div>
          {task.endDate && (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation()
                handleAction(() => onReschedule(task, null))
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

export default function MyTasksListView({
  tasks,
  projects,
  members,
  onTaskClick,
  onDeleteTask,
  onReschedule,
  onPriorityChange,
  onToggleComplete,
  onBulkMove,
  highlightedTaskId,
  inReadOnlyMode,
  onTriggerReadOnlyModal,
  availableTags = []
}: MyTasksListViewProps) {
  const { userDoc } = useUser()
  const shadowRoot = useShadowRoot()

  // Sorting state
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    column: "default",
    direction: "asc"
  })

  // Quick filter state
  const [quickFilters, setQuickFilters] = useState<QuickFilterState>({
    priorities: [],
    dueDates: [],
    projects: []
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

    if (sortConfig.column !== "default") {
      sorted.sort((a, b) => {
        switch (sortConfig.column) {
          case "title":
            return a.title.localeCompare(b.title)
          case "priority":
            const aPriority = PRIORITY_ORDER[migratePriority(a.priority)]
            const bPriority = PRIORITY_ORDER[migratePriority(b.priority)]
            return bPriority - aPriority // Higher priority first
          case "dueDate":
            const aDate = a.endDate?.toMillis?.() ?? a.endDate?.getTime?.() ?? Infinity
            const bDate = b.endDate?.toMillis?.() ?? b.endDate?.getTime?.() ?? Infinity
            return aDate - bDate
          case "project":
            const aProject = projects.find(p => p.id === a.projectId)?.name || ""
            const bProject = projects.find(p => p.id === b.projectId)?.name || ""
            return aProject.localeCompare(bProject)
          default:
            return 0
        }
      })
      if (sortConfig.direction === "desc") {
        sorted.reverse()
      }
    }

    return sorted
  }, [tasks, sortConfig, projects])

  // Apply quick filters
  const filteredAndSortedTasks = useMemo(() => {
    let result = sortedTasks

    // Priority filter (OR logic)
    if (quickFilters.priorities.length > 0) {
      result = result.filter(t =>
        quickFilters.priorities.includes(migratePriority(t.priority))
      )
    }

    // Project filter (OR logic)
    if (quickFilters.projects.length > 0) {
      result = result.filter(t =>
        quickFilters.projects.includes(t.projectId)
      )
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
        const dueDate = t.endDate.toDate ? t.endDate.toDate() : new Date(t.endDate)
        dueDate.setHours(0, 0, 0, 0)

        if (quickFilters.dueDates.includes('overdue') && dueDate < today) return true
        if (quickFilters.dueDates.includes('today') && dueDate.getTime() === today.getTime()) return true
        if (quickFilters.dueDates.includes('this-week') && dueDate >= today && dueDate <= weekEnd) return true
        return false
      })
    }

    return result
  }, [sortedTasks, quickFilters])

  // Check if any quick filters are active
  const hasActiveQuickFilters =
    quickFilters.priorities.length > 0 ||
    quickFilters.dueDates.length > 0 ||
    quickFilters.projects.length > 0

  // Get selected tasks
  const selectedTasks = useMemo(() =>
    tasks.filter(t => selectedTaskIds.has(t.id)),
    [tasks, selectedTaskIds]
  )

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

  // Get project name
  const getProjectName = (projectId: string): string => {
    return projects.find(p => p.id === projectId)?.name || "Unknown"
  }

  // Get member info
  const getMember = (userId: string) => members.find((m) => m.userId === userId)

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

  // Get tag color
  const getTagColor = (tagName: string): TagColor => {
    const normalized = tagName.toLowerCase().trim()
    const found = availableTags?.find(t => t.name === normalized)
    if (found) return found.color
    return getTagColorByHash(normalized)
  }

  // Completion state helpers (per-project based)
  const getProjectCompletionStatusIds = (projectId: string): string[] => {
    const project = projects.find(p => p.id === projectId)
    const statuses = project?.statuses ?? DEFAULT_STATUSES
    return statuses.filter(s => s.isCompletionState).map(s => s.id)
  }

  const isTaskComplete = (task: TaskDoc): boolean => {
    const completionIds = getProjectCompletionStatusIds(task.projectId)
    return completionIds.includes(task.status)
  }

  const taskHasCompletionState = (task: TaskDoc): boolean => {
    return getProjectCompletionStatusIds(task.projectId).length > 0
  }

  // Available projects for bulk move (exclude if ALL selected tasks are already in that project)
  const availableProjectsForMove = useMemo(() => {
    return projects.filter(p => {
      // Include project if at least one selected task is NOT in this project
      return selectedTasks.some(t => t.projectId !== p.id)
    })
  }, [projects, selectedTasks])

  // Bulk action handlers - Priority, Reschedule, Move, Delete
  const handleBulkPriorityChange = async (priority: TaskPriority) => {
    if (selectedTasks.length === 0) return
    setBulkActionLoading(true)
    try {
      for (const task of selectedTasks) {
        onPriorityChange(task, priority)
      }
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkReschedule = async (newDate: Date | null) => {
    if (selectedTasks.length === 0) return
    setBulkActionLoading(true)
    try {
      for (const task of selectedTasks) {
        onReschedule(task, newDate)
      }
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedTasks.length === 0) return
    setBulkActionLoading(true)
    try {
      for (const task of selectedTasks) {
        onDeleteTask(task)
      }
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
      setShowBulkDeleteConfirm(false)
    }
  }

  const handleBulkMove = async (targetProjectId: string) => {
    if (selectedTasks.length === 0 || !onBulkMove) return
    setBulkActionLoading(true)
    try {
      await onBulkMove(selectedTasks, targetProjectId)
      setSelectedTaskIds(new Set())
    } finally {
      setBulkActionLoading(false)
    }
  }

  // Quick reschedule helpers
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

  if (tasks.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center py-12">
        <div className="text-center">
          <p className="text-slate-500 text-sm">No tasks assigned to you</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-auto px-6 pb-24">
      {/* Header bar with bulk actions or task count */}
      <div className="flex items-center justify-between mb-3 pt-4">
        {selectedTaskIds.size > 0 ? (
          /* Bulk action toolbar - NO Complete */
          <div className="flex items-center gap-2">
            {/* Selection count + clear */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-indigo-600">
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

            {/* Priority dropdown */}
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

            {/* Reschedule dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  disabled={bulkActionLoading}
                  className="text-sm px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-700 flex items-center gap-1 disabled:opacity-50"
                >
                  <Calendar className="w-4 h-4" />
                  Reschedule
                  <ChevronDown className="w-3 h-3" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent container={shadowRoot} className="w-48">
                <DropdownMenuItem onClick={() => handleBulkReschedule(getTomorrow())}>
                  Tomorrow
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleBulkReschedule(getNextWeek())}>
                  Next week
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <div className="px-2 py-2">
                  <input
                    type="date"
                    onChange={(e) => {
                      const dateStr = e.target.value
                      if (dateStr) {
                        handleBulkReschedule(new Date(dateStr))
                      }
                    }}
                    className="px-2 py-1.5 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-400 outline-none w-full"
                  />
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleBulkReschedule(null)}>
                  Remove due date
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Move dropdown */}
            {onBulkMove && availableProjectsForMove.length > 0 && (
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
                <DropdownMenuContent container={shadowRoot} className="max-h-60 overflow-y-auto">
                  <DropdownMenuLabel className="text-xs text-slate-500">Move to board</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {availableProjectsForMove.map(project => (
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
            <button
              onClick={() => setShowBulkDeleteConfirm(true)}
              disabled={bulkActionLoading}
              className="text-sm px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* Normal task count */
          <div className="text-sm text-slate-500">
            {filteredAndSortedTasks.length} task{filteredAndSortedTasks.length !== 1 ? "s" : ""}
            {hasActiveQuickFilters && ` (filtered from ${tasks.length})`}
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
              {/* Priority section */}
              <DropdownMenuLabel className="text-xs text-slate-500 font-medium">Priority</DropdownMenuLabel>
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

              {/* Project section */}
              {projects.length > 0 && (
                <>
                  <DropdownMenuLabel className="text-xs text-slate-500 font-medium mt-2">Board</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {projects.map(project => (
                    <DropdownMenuCheckboxItem
                      key={project.id}
                      checked={quickFilters.projects.includes(project.id)}
                      onCheckedChange={() => toggleFilter('projects', project.id)}
                      onSelect={(e) => e.preventDefault()}
                    >
                      {project.name}
                    </DropdownMenuCheckboxItem>
                  ))}
                </>
              )}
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
                <DropdownMenuRadioItem value="project" onSelect={(e) => e.preventDefault()}>Board</DropdownMenuRadioItem>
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
              {/* Board */}
              <th className="w-36 text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Board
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
              <th className="w-32 text-left px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Assignees
              </th>
              {/* Quick Actions */}
              <th className="w-16 text-right px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filteredAndSortedTasks.map((task) => {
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
                      className="text-sm font-medium block truncate text-slate-800"
                      title={task.title}
                    >
                      {task.title}
                    </span>
                  </td>
                  {/* Project */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-sm text-slate-600 truncate block max-w-[130px]" title={getProjectName(task.projectId)}>
                      {getProjectName(task.projectId)}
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
                      isOverdue(task.endDate)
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
                  {/* Quick Actions */}
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <QuickActionsCell
                      task={task}
                      isHovered={hoveredRowId === task.id}
                      shadowRoot={shadowRoot}
                      onReschedule={onReschedule}
                      onToggleComplete={onToggleComplete}
                      taskHasCompletionState={taskHasCompletionState(task)}
                      isTaskComplete={isTaskComplete(task)}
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
