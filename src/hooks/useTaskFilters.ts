// src/hooks/useTaskFilters.ts
import { useState, useCallback, useMemo } from "react"
import type { TaskDoc, TaskPriority, TaskStatus } from "~/utils/db"
import type { TaskFilterState, QuickFilterPreset, DateFilterPreset } from "~/types/filters"
import { defaultFilterState } from "~/types/filters"
import { applyAllFilters, countActiveFilters } from "~/utils/taskFilters"

export type UseTaskFiltersReturn = {
  filters: TaskFilterState
  activeFilterCount: number

  // Search
  setSearchQuery: (query: string) => void

  // Quick filters
  toggleQuickFilter: (preset: QuickFilterPreset) => void
  isQuickFilterActive: (preset: QuickFilterPreset) => boolean

  // Advanced filters
  toggleStatus: (status: TaskStatus) => void
  togglePriority: (priority: TaskPriority) => void
  toggleAssignee: (userId: string) => void
  toggleProject: (projectId: string) => void
  toggleTag: (tag: string) => void
  setDateFilter: (filter: DateFilterPreset, customRange?: { start: Date; end: Date }) => void
  setShowDone: (show: boolean) => void

  // Boolean filters
  setHasSubtasks: (value: boolean | null) => void
  setHasLinks: (value: boolean | null) => void
  setHasEmails: (value: boolean | null) => void

  // Clear filters
  clearAllFilters: () => void
  clearSearch: () => void
  clearQuickFilters: () => void

  // Apply filters to tasks
  applyFilters: (tasks: TaskDoc[], currentUserId?: string) => TaskDoc[]
}

export function useTaskFilters(): UseTaskFiltersReturn {
  const [filters, setFilters] = useState<TaskFilterState>(defaultFilterState)

  // Count active filters
  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters])

  // Search
  const setSearchQuery = useCallback((query: string) => {
    setFilters((prev) => ({ ...prev, searchQuery: query }))
  }, [])

  const clearSearch = useCallback(() => {
    setFilters((prev) => ({ ...prev, searchQuery: "" }))
  }, [])

  // Quick filters
  const toggleQuickFilter = useCallback((preset: QuickFilterPreset) => {
    setFilters((prev) => ({
      ...prev,
      quickFilters: prev.quickFilters.includes(preset)
        ? prev.quickFilters.filter((p) => p !== preset)
        : [...prev.quickFilters, preset]
    }))
  }, [])

  const isQuickFilterActive = useCallback(
    (preset: QuickFilterPreset) => {
      return filters.quickFilters.includes(preset)
    },
    [filters.quickFilters]
  )

  const clearQuickFilters = useCallback(() => {
    setFilters((prev) => ({ ...prev, quickFilters: [] }))
  }, [])

  // Advanced filters - Status
  const toggleStatus = useCallback((status: TaskStatus) => {
    setFilters((prev) => ({
      ...prev,
      statusFilter: prev.statusFilter.includes(status)
        ? prev.statusFilter.filter((s) => s !== status)
        : [...prev.statusFilter, status]
    }))
  }, [])

  // Advanced filters - Priority
  const togglePriority = useCallback((priority: TaskPriority) => {
    setFilters((prev) => ({
      ...prev,
      priorityFilter: prev.priorityFilter.includes(priority)
        ? prev.priorityFilter.filter((p) => p !== priority)
        : [...prev.priorityFilter, priority]
    }))
  }, [])

  // Advanced filters - Assignee
  const toggleAssignee = useCallback((userId: string) => {
    setFilters((prev) => ({
      ...prev,
      assigneeFilter: prev.assigneeFilter.includes(userId)
        ? prev.assigneeFilter.filter((id) => id !== userId)
        : [...prev.assigneeFilter, userId]
    }))
  }, [])

  // Advanced filters - Project
  const toggleProject = useCallback((projectId: string) => {
    setFilters((prev) => ({
      ...prev,
      projectFilter: prev.projectFilter.includes(projectId)
        ? prev.projectFilter.filter((id) => id !== projectId)
        : [...prev.projectFilter, projectId]
    }))
  }, [])

  // Advanced filters - Tag
  const toggleTag = useCallback((tag: string) => {
    setFilters((prev) => ({
      ...prev,
      tagFilter: prev.tagFilter.includes(tag)
        ? prev.tagFilter.filter((t) => t !== tag)
        : [...prev.tagFilter, tag]
    }))
  }, [])

  // Advanced filters - Date
  const setDateFilter = useCallback(
    (filter: DateFilterPreset, customRange?: { start: Date; end: Date }) => {
      setFilters((prev) => ({
        ...prev,
        dateFilter: filter,
        customDateRange: customRange
      }))
    },
    []
  )

  // Show done toggle
  const setShowDone = useCallback((show: boolean) => {
    setFilters((prev) => ({ ...prev, showDone: show }))
  }, [])

  // Boolean filters
  const setHasSubtasks = useCallback((value: boolean | null) => {
    setFilters((prev) => ({ ...prev, hasSubtasks: value }))
  }, [])

  const setHasLinks = useCallback((value: boolean | null) => {
    setFilters((prev) => ({ ...prev, hasLinks: value }))
  }, [])

  const setHasEmails = useCallback((value: boolean | null) => {
    setFilters((prev) => ({ ...prev, hasEmails: value }))
  }, [])

  // Clear all filters
  const clearAllFilters = useCallback(() => {
    setFilters(defaultFilterState)
  }, [])

  // Apply filters to tasks
  const applyFilters = useCallback(
    (tasks: TaskDoc[], currentUserId?: string) => {
      return applyAllFilters(tasks, filters, currentUserId)
    },
    [filters]
  )

  return {
    filters,
    activeFilterCount,
    setSearchQuery,
    toggleQuickFilter,
    isQuickFilterActive,
    toggleStatus,
    togglePriority,
    toggleAssignee,
    toggleProject,
    toggleTag,
    setDateFilter,
    setShowDone,
    setHasSubtasks,
    setHasLinks,
    setHasEmails,
    clearAllFilters,
    clearSearch,
    clearQuickFilters,
    applyFilters
  }
}
