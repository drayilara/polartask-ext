// src/utils/taskFilters.ts
import type { TaskDoc } from "~/utils/db"
import type { TaskFilterState, QuickFilterPreset } from "~/types/filters"

/**
 * Check if text contains search query (case-insensitive)
 */
function matchesSearch(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.toLowerCase())
}

/**
 * Filter tasks by search query (searches title, description, and tags)
 */
export function filterBySearch(tasks: TaskDoc[], query: string): TaskDoc[] {
  if (!query.trim()) return tasks

  const trimmedQuery = query.trim()
  return tasks.filter((task) => {
    // Search in title
    if (matchesSearch(task.title, trimmedQuery)) return true

    // Search in description
    if (task.description && matchesSearch(task.description, trimmedQuery)) return true

    // Search in tags
    if (task.tags.some((tag) => matchesSearch(tag, trimmedQuery))) return true

    return false
  })
}

/**
 * Apply quick filter preset
 */
export function applyQuickFilter(
  tasks: TaskDoc[],
  preset: QuickFilterPreset,
  currentUserId?: string
): TaskDoc[] {
  switch (preset) {
    case "my_tasks":
      if (!currentUserId) return tasks
      return tasks.filter((task) => task.assignees.includes(currentUserId))

    case "unassigned":
      return tasks.filter((task) => task.assignees.length === 0)

    case "due_this_week": {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const sevenDaysFromNow = new Date(today)
      sevenDaysFromNow.setDate(today.getDate() + 7)

      return tasks.filter((task) => {
        if (!task.endDate) return false
        const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
        return dueDate >= today && dueDate <= sevenDaysFromNow
      })
    }

    case "overdue": {
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      return tasks.filter((task) => {
        if (!task.endDate) return false
        const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
        return dueDate < today
      })
    }

    case "high_priority":
      return tasks.filter((task) => task.priority === "priority" || task.priority === "urgent")

    default:
      return tasks
  }
}

/**
 * Filter by status
 */
export function filterByStatus(tasks: TaskDoc[], statuses: string[]): TaskDoc[] {
  if (statuses.length === 0) return tasks
  return tasks.filter((task) => statuses.includes(task.status))
}

/**
 * Filter by priority
 */
export function filterByPriority(tasks: TaskDoc[], priorities: string[]): TaskDoc[] {
  if (priorities.length === 0) return tasks
  return tasks.filter((task) => priorities.includes(task.priority))
}

/**
 * Filter by assignees
 */
export function filterByAssignees(tasks: TaskDoc[], assigneeIds: string[]): TaskDoc[] {
  if (assigneeIds.length === 0) return tasks
  return tasks.filter((task) =>
    task.assignees.some((assigneeId) => assigneeIds.includes(assigneeId))
  )
}

/**
 * Filter by projects
 */
export function filterByProjects(tasks: TaskDoc[], projectIds: string[]): TaskDoc[] {
  if (projectIds.length === 0) return tasks
  return tasks.filter((task) => projectIds.includes(task.projectId))
}

/**
 * Filter by tags
 */
export function filterByTags(tasks: TaskDoc[], tags: string[]): TaskDoc[] {
  if (tags.length === 0) return tasks
  return tasks.filter((task) => task.tags.some((tag) => tags.includes(tag)))
}

/**
 * Filter by due date
 */
export function filterByDueDate(
  tasks: TaskDoc[],
  dateFilter: string,
  customRange?: { start: Date; end: Date }
): TaskDoc[] {
  if (dateFilter === "any") return tasks

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  switch (dateFilter) {
    case "today":
      return tasks.filter((task) => {
        if (!task.endDate) return false
        const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
        dueDate.setHours(0, 0, 0, 0)
        return dueDate.getTime() === today.getTime()
      })

    case "this_week": {
      const sevenDaysFromNow = new Date(today)
      sevenDaysFromNow.setDate(today.getDate() + 7)

      return tasks.filter((task) => {
        if (!task.endDate) return false
        const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
        return dueDate >= today && dueDate <= sevenDaysFromNow
      })
    }

    case "overdue":
      return tasks.filter((task) => {
        if (!task.endDate) return false
        const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
        return dueDate < today
      })

    case "custom":
      if (!customRange) return tasks
      return tasks.filter((task) => {
        if (!task.endDate) return false
        const dueDate = task.endDate.toDate ? task.endDate.toDate() : new Date(task.endDate)
        return dueDate >= customRange.start && dueDate <= customRange.end
      })

    default:
      return tasks
  }
}

/**
 * Filter by boolean properties (has subtasks, links, emails)
 */
export function filterByBooleanProps(
  tasks: TaskDoc[],
  hasSubtasks: boolean | null,
  hasLinks: boolean | null,
  hasEmails: boolean | null
): TaskDoc[] {
  let filtered = tasks

  if (hasSubtasks !== null) {
    filtered = filtered.filter((task) =>
      hasSubtasks ? task.subtasks.length > 0 : task.subtasks.length === 0
    )
  }

  if (hasLinks !== null) {
    filtered = filtered.filter((task) => (hasLinks ? task.links.length > 0 : task.links.length === 0))
  }

  if (hasEmails !== null) {
    filtered = filtered.filter((task) =>
      hasEmails ? task.mailAttachments.length > 0 : task.mailAttachments.length === 0
    )
  }

  return filtered
}

/**
 * Apply all filters to a list of tasks
 */
export function applyAllFilters(
  tasks: TaskDoc[],
  filters: TaskFilterState,
  currentUserId?: string
): TaskDoc[] {
  let filtered = tasks

  // Apply search query
  if (filters.searchQuery) {
    filtered = filterBySearch(filtered, filters.searchQuery)
  }

  // Apply quick filter presets
  filters.quickFilters.forEach((preset) => {
    filtered = applyQuickFilter(filtered, preset, currentUserId)
  })

  // Apply status filter
  if (filters.statusFilter.length > 0) {
    filtered = filterByStatus(filtered, filters.statusFilter)
  }

  // Apply priority filter
  if (filters.priorityFilter.length > 0) {
    filtered = filterByPriority(filtered, filters.priorityFilter)
  }

  // Apply assignee filter
  if (filters.assigneeFilter.length > 0) {
    filtered = filterByAssignees(filtered, filters.assigneeFilter)
  }

  // Apply project filter
  if (filters.projectFilter.length > 0) {
    filtered = filterByProjects(filtered, filters.projectFilter)
  }

  // Apply tag filter
  if (filters.tagFilter.length > 0) {
    filtered = filterByTags(filtered, filters.tagFilter)
  }

  // Apply date filter
  if (filters.dateFilter !== "any") {
    filtered = filterByDueDate(filtered, filters.dateFilter, filters.customDateRange)
  }

  // Apply boolean filters
  filtered = filterByBooleanProps(filtered, filters.hasSubtasks, filters.hasLinks, filters.hasEmails)

  // Filter out "done" tasks if showDone is false
  if (!filters.showDone) {
    filtered = filtered.filter((task) => task.status !== "done")
  }

  return filtered
}

/**
 * Count active filters (for badge display)
 */
export function countActiveFilters(filters: TaskFilterState): number {
  let count = 0

  if (filters.searchQuery.trim()) count++
  count += filters.quickFilters.length
  if (filters.statusFilter.length > 0) count++
  if (filters.priorityFilter.length > 0) count++
  if (filters.assigneeFilter.length > 0) count++
  if (filters.projectFilter.length > 0) count++
  if (filters.tagFilter.length > 0) count++
  if (filters.dateFilter !== "any") count++
  if (filters.hasSubtasks !== null) count++
  if (filters.hasLinks !== null) count++
  if (filters.hasEmails !== null) count++
  // Only count if hiding completed (non-default state)
  if (!filters.showDone) count++

  return count
}
