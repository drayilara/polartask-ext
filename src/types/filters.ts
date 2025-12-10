// src/types/filters.ts
import type { Timestamp } from "firebase/firestore"
import type { TaskPriority, TaskStatus } from "~/utils/db"

export type QuickFilterPreset =
  | "my_tasks"
  | "unassigned"
  | "due_this_week"
  | "overdue"
  | "high_priority"

export type DateFilterPreset =
  | "any"
  | "today"
  | "this_week"
  | "overdue"
  | "custom"

export type ProjectStatusCombo = {
  projectId: string
  statuses: string[] // Empty array = all statuses for this project
}

export type HierarchicalFilterMode = "legacy" | "hierarchical"

export type TaskFilterState = {
  // Text search
  searchQuery: string

  // Quick filter presets
  quickFilters: QuickFilterPreset[]

  // Advanced filters
  statusFilter: TaskStatus[]
  priorityFilter: TaskPriority[]
  assigneeFilter: string[] // user IDs
  projectFilter: string[] // project IDs (My Tasks view only) - LEGACY
  tagFilter: string[]
  colorFilter: string[] // color IDs (rose, sky, emerald, amber, violet, orange)
  dateFilter: DateFilterPreset
  customDateRange?: { start: Date; end: Date }

  // Hierarchical project-status filters (My Tasks view only)
  hierarchicalFilters: ProjectStatusCombo[]
  filterMode: HierarchicalFilterMode

  // Boolean filters
  hasSubtasks: boolean | null // null = any, true = has, false = doesn't have
  hasLinks: boolean | null
  hasEmails: boolean | null
  hasComments: boolean | null
}

export const defaultFilterState: TaskFilterState = {
  searchQuery: "",
  quickFilters: [],
  statusFilter: [],
  priorityFilter: [],
  assigneeFilter: [],
  projectFilter: [],
  tagFilter: [],
  colorFilter: [],
  dateFilter: "any",
  customDateRange: undefined,
  hierarchicalFilters: [],
  filterMode: "legacy",
  hasSubtasks: null,
  hasLinks: null,
  hasEmails: null,
  hasComments: null
}

export type SavedFilter = {
  id: string
  name: string
  description?: string
  viewType: "team" | "my-tasks"
  workspaceId: string // Track which workspace this filter belongs to
  filterState: TaskFilterState
  createdAt: Timestamp
  updatedAt: Timestamp
  lastUsedAt: Timestamp
}
