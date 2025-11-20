// src/utils/validateSavedFilter.ts
import type { TaskFilterState } from "~/types/filters"
import type { ProjectDoc, MemberDoc } from "~/utils/db"

export type ValidationResult = {
  isValid: boolean
  invalidRefs: string[]
}

/**
 * Validates that all entity references in a saved filter still exist in the workspace
 * Returns validation result with list of invalid references
 */
export function validateFilterReferences(
  filterState: TaskFilterState,
  projects: ProjectDoc[],
  members: MemberDoc[]
): ValidationResult {
  const invalidRefs: string[] = []
  const projectIds = new Set(projects.map((p) => p.id))
  const memberIds = new Set(members.map((m) => m.userId))

  // Validate project filters (legacy mode)
  if (filterState.projectFilter.length > 0) {
    filterState.projectFilter.forEach((projectId) => {
      if (!projectIds.has(projectId)) {
        invalidRefs.push(`Project: ${projectId}`)
      }
    })
  }

  // Validate hierarchical project-status combos
  if (filterState.hierarchicalFilters.length > 0) {
    filterState.hierarchicalFilters.forEach((combo) => {
      if (!projectIds.has(combo.projectId)) {
        invalidRefs.push(`Project: ${combo.projectId}`)
      }
    })
  }

  // Validate assignee filters
  if (filterState.assigneeFilter.length > 0) {
    filterState.assigneeFilter.forEach((userId) => {
      if (!memberIds.has(userId)) {
        invalidRefs.push(`Assignee: ${userId}`)
      }
    })
  }

  return {
    isValid: invalidRefs.length === 0,
    invalidRefs
  }
}
