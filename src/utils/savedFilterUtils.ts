import type { TaskFilterState, SavedFilter } from "~/types/filters"

/**
 * Normalizes a filter state for comparison by sorting all arrays.
 * This ensures that filter states with the same values in different orders
 * are considered equal.
 */
export function normalizeFilterState(state: TaskFilterState): TaskFilterState {
  return {
    ...state,
    quickFilters: [...state.quickFilters].sort(),
    statusFilter: [...state.statusFilter].sort(),
    priorityFilter: [...state.priorityFilter].sort(),
    assigneeFilter: [...state.assigneeFilter].sort(),
    projectFilter: [...state.projectFilter].sort(),
    tagFilter: [...state.tagFilter].sort(),
    colorFilter: [...state.colorFilter].sort(),
    hierarchicalFilters: [...state.hierarchicalFilters]
      .map((combo) => ({
        ...combo,
        statuses: [...combo.statuses].sort(),
      }))
      .sort((a, b) => a.projectId.localeCompare(b.projectId)),
  }
}

/**
 * Compares two arrays for equality (order-independent after normalization).
 */
function arraysEqual<T>(arr1: T[], arr2: T[]): boolean {
  if (arr1.length !== arr2.length) return false
  return arr1.every((item, index) => item === arr2[index])
}

/**
 * Compares two hierarchical filter arrays for equality.
 */
function hierarchicalFiltersEqual(
  filters1: Array<{ projectId: string; statuses: string[] }>,
  filters2: Array<{ projectId: string; statuses: string[] }>
): boolean {
  if (filters1.length !== filters2.length) return false

  return filters1.every((combo1, index) => {
    const combo2 = filters2[index]
    return (
      combo1.projectId === combo2.projectId &&
      arraysEqual(combo1.statuses, combo2.statuses)
    )
  })
}

/**
 * Compares custom date ranges for equality.
 */
function customDateRangesEqual(
  range1: { start: Date; end: Date } | undefined,
  range2: { start: Date; end: Date } | undefined
): boolean {
  if (!range1 && !range2) return true
  if (!range1 || !range2) return false

  return (
    range1.start.getTime() === range2.start.getTime() &&
    range1.end.getTime() === range2.end.getTime()
  )
}

/**
 * Deep comparison of two filter states.
 * Returns true if they are functionally equivalent.
 */
export function areFilterStatesEqual(
  state1: TaskFilterState,
  state2: TaskFilterState
): boolean {
  const normalized1 = normalizeFilterState(state1)
  const normalized2 = normalizeFilterState(state2)

  return (
    // String comparisons
    normalized1.searchQuery === normalized2.searchQuery &&
    normalized1.dateFilter === normalized2.dateFilter &&
    normalized1.filterMode === normalized2.filterMode &&

    // Array comparisons
    arraysEqual(normalized1.quickFilters, normalized2.quickFilters) &&
    arraysEqual(normalized1.statusFilter, normalized2.statusFilter) &&
    arraysEqual(normalized1.priorityFilter, normalized2.priorityFilter) &&
    arraysEqual(normalized1.assigneeFilter, normalized2.assigneeFilter) &&
    arraysEqual(normalized1.projectFilter, normalized2.projectFilter) &&
    arraysEqual(normalized1.tagFilter, normalized2.tagFilter) &&
    arraysEqual(normalized1.colorFilter, normalized2.colorFilter) &&

    // Complex comparisons
    hierarchicalFiltersEqual(
      normalized1.hierarchicalFilters,
      normalized2.hierarchicalFilters
    ) &&
    customDateRangesEqual(
      normalized1.customDateRange,
      normalized2.customDateRange
    ) &&

    // Boolean/null comparisons
    normalized1.hasSubtasks === normalized2.hasSubtasks &&
    normalized1.hasLinks === normalized2.hasLinks &&
    normalized1.hasEmails === normalized2.hasEmails
  )
}

/**
 * Finds the first saved filter that matches the current filter state.
 * Returns null if no match is found.
 */
export function findMatchingSavedFilter(
  currentState: TaskFilterState,
  savedFilters: SavedFilter[]
): SavedFilter | null {
  return (
    savedFilters.find((savedFilter) =>
      areFilterStatesEqual(currentState, savedFilter.filterState)
    ) ?? null
  )
}
