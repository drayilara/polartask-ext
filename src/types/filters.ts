// src/types/filters.ts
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

export type TaskFilterState = {
  // Text search
  searchQuery: string

  // Quick filter presets
  quickFilters: QuickFilterPreset[]

  // Advanced filters
  statusFilter: TaskStatus[]
  priorityFilter: TaskPriority[]
  assigneeFilter: string[] // user IDs
  projectFilter: string[] // project IDs (My Tasks view only)
  tagFilter: string[]
  dateFilter: DateFilterPreset
  customDateRange?: { start: Date; end: Date }

  // Boolean filters
  showDone: boolean
  hasSubtasks: boolean | null // null = any, true = has, false = doesn't have
  hasLinks: boolean | null
  hasEmails: boolean | null
}

export const defaultFilterState: TaskFilterState = {
  searchQuery: "",
  quickFilters: [],
  statusFilter: [],
  priorityFilter: [],
  assigneeFilter: [],
  projectFilter: [],
  tagFilter: [],
  dateFilter: "any",
  customDateRange: undefined,
  showDone: true,
  hasSubtasks: null,
  hasLinks: null,
  hasEmails: null
}
