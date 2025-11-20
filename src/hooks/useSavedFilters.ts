// src/hooks/useSavedFilters.ts
import { useEffect, useState, useCallback, useMemo } from "react"
import { collection, onSnapshot, query, where, orderBy } from "firebase/firestore"
import { db } from "~/utils/firebase"
import {
  createSavedFilter,
  updateSavedFilter,
  updateSavedFilterLastUsed,
  deleteSavedFilter
} from "~/utils/db"
import type { SavedFilter, TaskFilterState } from "~/types/filters"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import { validateFilterReferences, type ValidationResult } from "~/utils/validateSavedFilter"
import type { ProjectDoc, MemberDoc } from "~/utils/db"
import { findMatchingSavedFilter } from "~/utils/savedFilterUtils"

export type UseSavedFiltersReturn = {
  savedFilters: SavedFilter[]
  activeFilterId: string | null
  loading: boolean
  saveCurrentFilter: (name: string, description?: string) => Promise<void>
  applySavedFilter: (filterId: string) => Promise<ValidationResult>
  deleteSavedFilter: (filterId: string) => Promise<void>
  renameSavedFilter: (filterId: string, newName: string) => Promise<void>
}

/**
 * Hook to manage saved filters for the current user and workspace
 * Filters are user-scoped but filtered by workspace and view type
 */
export function useSavedFilters(
  userId: string | null | undefined,
  workspaceId: string | null | undefined,
  viewType: "team" | "my-tasks",
  filterControls: UseTaskFiltersReturn,
  projects: ProjectDoc[],
  members: MemberDoc[]
): UseSavedFiltersReturn {
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([])
  const [loading, setLoading] = useState(true)
  const [activeFilterId, setActiveFilterId] = useState<string | null>(null)

  // Auto-detect which saved filter matches current filter state
  useEffect(() => {
    if (!savedFilters.length) {
      setActiveFilterId(null)
      return
    }

    const matchingFilter = findMatchingSavedFilter(
      filterControls.filters,
      savedFilters
    )

    setActiveFilterId(matchingFilter?.id ?? null)
  }, [filterControls.filters, savedFilters])

  // Real-time listener for saved filters
  useEffect(() => {
    if (!userId || !workspaceId) {
      setSavedFilters([])
      setLoading(false)
      return
    }

    const savedFiltersRef = collection(db, `users/${userId}/savedFilters`)
    const q = query(
      savedFiltersRef,
      where("workspaceId", "==", workspaceId),
      where("viewType", "==", viewType),
      orderBy("lastUsedAt", "desc")
    )

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const filters = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        })) as SavedFilter[]

        setSavedFilters(filters)
        setLoading(false)
      },
      (error) => {
        console.error("Error fetching saved filters:", error)
        setLoading(false)
      }
    )

    return () => unsub()
  }, [userId, workspaceId, viewType])

  // Save current filter state
  const saveCurrentFilter = useCallback(
    async (name: string, description?: string) => {
      if (!userId || !workspaceId) {
        throw new Error("User ID and workspace ID are required")
      }

      const filterState = filterControls.filters

      try {
        await createSavedFilter(userId, workspaceId, name, viewType, filterState, description)
      } catch (error) {
        console.error("Error saving filter:", error)
        throw error
      }
    },
    [userId, workspaceId, viewType, filterControls.filters]
  )

  // Apply a saved filter with validation
  const applySavedFilter = useCallback(
    async (filterId: string): Promise<ValidationResult> => {
      if (!userId) {
        throw new Error("User ID is required")
      }

      const savedFilter = savedFilters.find((f) => f.id === filterId)
      if (!savedFilter) {
        throw new Error("Saved filter not found")
      }

      // Validate filter references
      const validationResult = validateFilterReferences(
        savedFilter.filterState,
        projects,
        members
      )

      // Apply the filter state using filterControls
      const state = savedFilter.filterState

      // Clear all filters first
      filterControls.clearAllFilters()

      // Apply search query
      if (state.searchQuery) {
        filterControls.setSearchQuery(state.searchQuery)
      }

      // Apply quick filters
      state.quickFilters.forEach((preset) => {
        filterControls.toggleQuickFilter(preset)
      })

      // Apply status filters (if valid project references)
      if (validationResult.isValid || state.statusFilter.length > 0) {
        state.statusFilter.forEach((status) => {
          filterControls.toggleStatus(status)
        })
      }

      // Apply priority filters
      state.priorityFilter.forEach((priority) => {
        filterControls.togglePriority(priority)
      })

      // Apply assignee filters (only valid ones)
      const validMemberIds = new Set(members.map((m) => m.userId))
      state.assigneeFilter.forEach((assigneeId) => {
        if (validMemberIds.has(assigneeId)) {
          filterControls.toggleAssignee(assigneeId)
        }
      })

      // Apply project filters (legacy, only valid ones)
      const validProjectIds = new Set(projects.map((p) => p.id))
      state.projectFilter.forEach((projectId) => {
        if (validProjectIds.has(projectId)) {
          filterControls.toggleProject(projectId)
        }
      })

      // Apply hierarchical filters (only valid ones)
      state.hierarchicalFilters.forEach((combo) => {
        if (validProjectIds.has(combo.projectId)) {
          if (combo.statuses.length === 0) {
            // All statuses for this project
            filterControls.toggleProjectStatusCombo(combo.projectId)
          } else {
            // Specific statuses
            combo.statuses.forEach((status) => {
              filterControls.toggleProjectStatusCombo(combo.projectId, status)
            })
          }
        }
      })

      // Apply tag filters
      state.tagFilter.forEach((tag) => {
        filterControls.toggleTag(tag)
      })

      // Apply color filters
      state.colorFilter.forEach((color) => {
        filterControls.toggleColor(color)
      })

      // Apply date filter
      if (state.dateFilter !== "any") {
        filterControls.setDateFilter(state.dateFilter, state.customDateRange)
      }

      // Apply boolean filters
      if (state.hasSubtasks !== null) {
        filterControls.setHasSubtasks(state.hasSubtasks)
      }
      if (state.hasLinks !== null) {
        filterControls.setHasLinks(state.hasLinks)
      }
      if (state.hasEmails !== null) {
        filterControls.setHasEmails(state.hasEmails)
      }

      // Update last used timestamp
      try {
        await updateSavedFilterLastUsed(userId, filterId)
      } catch (error) {
        console.error("Error updating last used timestamp:", error)
      }

      return validationResult
    },
    [userId, savedFilters, projects, members, filterControls]
  )

  // Delete a saved filter
  const deleteFilter = useCallback(
    async (filterId: string) => {
      if (!userId) {
        throw new Error("User ID is required")
      }

      try {
        await deleteSavedFilter(userId, filterId)
      } catch (error) {
        console.error("Error deleting filter:", error)
        throw error
      }
    },
    [userId]
  )

  // Rename a saved filter
  const renameFilter = useCallback(
    async (filterId: string, newName: string) => {
      if (!userId) {
        throw new Error("User ID is required")
      }

      try {
        await updateSavedFilter(userId, filterId, { name: newName })
      } catch (error) {
        console.error("Error renaming filter:", error)
        throw error
      }
    },
    [userId]
  )

  return useMemo(
    () => ({
      savedFilters,
      activeFilterId,
      loading,
      saveCurrentFilter,
      applySavedFilter,
      deleteSavedFilter: deleteFilter,
      renameSavedFilter: renameFilter
    }),
    [savedFilters, activeFilterId, loading, saveCurrentFilter, applySavedFilter, deleteFilter, renameFilter]
  )
}
