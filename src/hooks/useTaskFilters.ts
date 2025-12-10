// src/hooks/useTaskFilters.ts
import { useState, useCallback, useMemo } from "react"
import type { TaskDoc, TaskPriority, TaskStatus, ProjectDoc, WorkspaceMemberDoc } from "~/utils/db"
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
  toggleColor: (color: string) => void
  setDateFilter: (filter: DateFilterPreset, customRange?: { start: Date; end: Date }) => void

  // Boolean filters
  setHasSubtasks: (value: boolean | null) => void
  setHasLinks: (value: boolean | null) => void
  setHasEmails: (value: boolean | null) => void
  setHasComments: (value: boolean | null) => void

  // Hierarchical project-status filters (My Tasks view only)
  toggleProjectStatusCombo: (projectId: string, status?: string) => void
  isProjectSelected: (projectId: string) => boolean
  isProjectStatusSelected: (projectId: string, status: string) => boolean
  toggleAllProjectStatuses: (projectId: string, allStatuses: string[]) => void
  clearHierarchicalFilters: () => void

  // Clear filters
  clearAllFilters: () => void
  clearSearch: () => void
  clearQuickFilters: () => void

  // Apply filters to tasks
  applyFilters: (tasks: TaskDoc[], currentUserId?: string, completionStatusIds?: string[]) => TaskDoc[]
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

  // Advanced filters - Color
  const toggleColor = useCallback((color: string) => {
    setFilters((prev) => ({
      ...prev,
      colorFilter: prev.colorFilter.includes(color)
        ? prev.colorFilter.filter((c) => c !== color)
        : [...prev.colorFilter, color]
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

  const setHasComments = useCallback((value: boolean | null) => {
    setFilters((prev) => ({ ...prev, hasComments: value }))
  }, [])

  // Hierarchical project-status filters
  const toggleProjectStatusCombo = useCallback((projectId: string, status?: string) => {
    setFilters((prev) => {
      const newHierarchicalFilters = [...prev.hierarchicalFilters]
      const projectIndex = newHierarchicalFilters.findIndex(
        (combo) => combo.projectId === projectId
      )

      if (status === undefined) {
        // Toggle entire project (all statuses)
        if (projectIndex >= 0) {
          // Project exists, remove it
          newHierarchicalFilters.splice(projectIndex, 1)
        } else {
          // Project doesn't exist, add it with all statuses (empty array = all)
          newHierarchicalFilters.push({ projectId, statuses: [] })
        }
      } else {
        // Toggle specific status within project
        if (projectIndex >= 0) {
          const combo = newHierarchicalFilters[projectIndex]

          if (combo.statuses.length === 0) {
            // Currently "all statuses" selected, can't toggle individual status
            // Remove the project entirely when first status is toggled
            newHierarchicalFilters.splice(projectIndex, 1)
            // Add back with just this status
            newHierarchicalFilters.push({ projectId, statuses: [status] })
          } else if (combo.statuses.includes(status)) {
            // Status exists, remove it
            const newStatuses = combo.statuses.filter((s) => s !== status)
            if (newStatuses.length === 0) {
              // No more statuses, remove project
              newHierarchicalFilters.splice(projectIndex, 1)
            } else {
              newHierarchicalFilters[projectIndex] = { ...combo, statuses: newStatuses }
            }
          } else {
            // Status doesn't exist, add it
            newHierarchicalFilters[projectIndex] = {
              ...combo,
              statuses: [...combo.statuses, status]
            }
          }
        } else {
          // Project doesn't exist, create it with this status
          newHierarchicalFilters.push({ projectId, statuses: [status] })
        }
      }

      return {
        ...prev,
        hierarchicalFilters: newHierarchicalFilters,
        filterMode: newHierarchicalFilters.length > 0 ? "hierarchical" : "legacy"
      }
    })
  }, [])

  const isProjectSelected = useCallback(
    (projectId: string) => {
      return filters.hierarchicalFilters.some((combo) => combo.projectId === projectId)
    },
    [filters.hierarchicalFilters]
  )

  const isProjectStatusSelected = useCallback(
    (projectId: string, status: string) => {
      const combo = filters.hierarchicalFilters.find((c) => c.projectId === projectId)
      if (!combo) return false
      // Empty statuses array means all statuses selected
      if (combo.statuses.length === 0) return true
      return combo.statuses.includes(status)
    },
    [filters.hierarchicalFilters]
  )

  const toggleAllProjectStatuses = useCallback((projectId: string, allStatuses: string[]) => {
    setFilters((prev) => {
      const newHierarchicalFilters = [...prev.hierarchicalFilters]
      const projectIndex = newHierarchicalFilters.findIndex(
        (combo) => combo.projectId === projectId
      )

      const combo = projectIndex >= 0 ? newHierarchicalFilters[projectIndex] : null

      // Check if all statuses are currently selected
      const allSelected = combo && (
        combo.statuses.length === 0 ||
        combo.statuses.length === allStatuses.length
      )

      if (allSelected) {
        // Deselect all (remove project)
        if (projectIndex >= 0) {
          newHierarchicalFilters.splice(projectIndex, 1)
        }
      } else {
        // Select all (set to empty array = all statuses)
        if (projectIndex >= 0) {
          newHierarchicalFilters[projectIndex] = { projectId, statuses: [] }
        } else {
          newHierarchicalFilters.push({ projectId, statuses: [] })
        }
      }

      return {
        ...prev,
        hierarchicalFilters: newHierarchicalFilters,
        filterMode: newHierarchicalFilters.length > 0 ? "hierarchical" : "legacy"
      }
    })
  }, [])

  const clearHierarchicalFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      hierarchicalFilters: [],
      filterMode: "legacy"
    }))
  }, [])

  // Clear all filters
  const clearAllFilters = useCallback(() => {
    setFilters(defaultFilterState)
  }, [])

  // Apply filters to tasks
  const applyFilters = useCallback(
    (tasks: TaskDoc[], currentUserId?: string, completionStatusIds: string[] = ["done"]) => {
      return applyAllFilters(tasks, filters, currentUserId, completionStatusIds)
    },
    [filters]
  )

  return useMemo(
    () => ({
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
      toggleColor,
      setDateFilter,
      setHasSubtasks,
      setHasLinks,
      setHasEmails,
      setHasComments,
      toggleProjectStatusCombo,
      isProjectSelected,
      isProjectStatusSelected,
      toggleAllProjectStatuses,
      clearHierarchicalFilters,
      clearAllFilters,
      clearSearch,
      clearQuickFilters,
      applyFilters
    }),
    [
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
      toggleColor,
      setDateFilter,
      setHasSubtasks,
      setHasLinks,
      setHasEmails,
      setHasComments,
      toggleProjectStatusCombo,
      isProjectSelected,
      isProjectStatusSelected,
      toggleAllProjectStatuses,
      clearHierarchicalFilters,
      clearAllFilters,
      clearSearch,
      clearQuickFilters
    ]
  )
}
