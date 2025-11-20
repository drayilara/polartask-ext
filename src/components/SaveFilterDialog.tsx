// src/components/SaveFilterDialog.tsx
import { useState, useEffect, useRef, useMemo } from "react"
import { useToast } from "~/hooks/useToast"
import type { SavedFilter, QuickFilterPreset, TaskFilterState } from "~/types/filters"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { StatusDefinition, ProjectDoc, MemberDoc } from "~/utils/db"

type SaveFilterDialogProps = {
  open: boolean
  onClose: () => void
  onSave: (name: string, description?: string, filterState?: TaskFilterState) => Promise<void>
  activeFilterCount?: number
  mode?: "create" | "edit"
  existingFilter?: SavedFilter | null
  filterControls?: UseTaskFiltersReturn
  statuses?: StatusDefinition[]
  projects?: ProjectDoc[]
  members?: MemberDoc[]
  userDoc?: any
}

export default function SaveFilterDialog({
  open,
  onClose,
  onSave,
  activeFilterCount,
  mode = "create",
  existingFilter,
  filterControls,
  statuses = [],
  projects = [],
  members = [],
  userDoc
}: SaveFilterDialogProps) {
  const { showToast } = useToast()
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [loading, setLoading] = useState(false)
  const nameInputRef = useRef<HTMLInputElement>(null)

  // Local state for managing filterState in edit mode
  const [editedFilterState, setEditedFilterState] = useState<TaskFilterState | null>(null)

  // Calculate active filter count based on mode (excluding custom dates)
  const currentFilterCount = useMemo(() => {
    if (mode === "edit" && editedFilterState) {
      // Count filters in the edited state
      const count = countFiltersInState(editedFilterState)
      // Subtract 1 if custom date is active (custom dates cannot be saved)
      return editedFilterState.dateFilter === "custom" ? Math.max(0, count - 1) : count
    }
    const count = filterControls?.activeFilterCount ?? 0
    // Subtract 1 if custom date is active (custom dates cannot be saved)
    return filterControls?.filters.dateFilter === "custom" ? Math.max(0, count - 1) : count
  }, [mode, editedFilterState, filterControls?.activeFilterCount, filterControls?.filters.dateFilter])

  // Validate: name is required, max 50 chars, and must have filters
  const hasFilters = currentFilterCount > 0
  const isValid = name.trim().length > 0 && name.trim().length <= 50 && hasFilters

  // Pre-populate fields when in edit mode or reset when dialog closes
  useEffect(() => {
    if (open) {
      if (mode === "edit" && existingFilter) {
        setName(existingFilter.name)
        setDescription(existingFilter.description || "")
        setEditedFilterState(existingFilter.filterState)
      }
      nameInputRef.current?.focus()
    } else {
      // Reset form when dialog closes
      setName("")
      setDescription("")
      setEditedFilterState(null)
    }
  }, [open, mode, existingFilter])

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Escape to cancel
      if (e.key === "Escape") {
        e.preventDefault()
        handleClose()
      }
      // Cmd/Ctrl+Enter to save
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && isValid && !loading) {
        e.preventDefault()
        handleSave()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, isValid, loading, name, description])

  const handleSave = async () => {
    if (!isValid || loading) return

    setLoading(true)
    try {
      // Determine which filterState to save
      let filterStateToSave = mode === "edit" && editedFilterState
        ? editedFilterState
        : filterControls?.filters

      // Strip custom date filter if present (custom dates cannot be saved)
      if (filterStateToSave?.dateFilter === "custom") {
        filterStateToSave = {
          ...filterStateToSave,
          dateFilter: "any",
          customDateRange: undefined
        }
      }

      await onSave(name.trim(), description.trim() || undefined, filterStateToSave)
      showToast({
        type: "success",
        message: mode === "edit" ? "Filter updated successfully" : "Filter saved successfully"
      })
      handleClose()
    } catch (error) {
      console.error(`Error ${mode === "edit" ? "updating" : "saving"} filter:`, error)
      showToast({
        type: "error",
        message: mode === "edit" ? "Failed to update filter" : "Failed to save filter"
      })
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading) {
      onClose()
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/40"
      style={{
        animation: "fadeIn 180ms cubic-bezier(0.2, 0.8, 0.2, 1)"
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose()
        }
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 overflow-hidden"
        style={{
          animation: "scaleIn 220ms cubic-bezier(0.2, 0.8, 0.2, 1)"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            {mode === "edit" ? "Edit Filter" : "Save Filter"}
          </h2>
          {mode === "create" && activeFilterCount !== undefined && (
            <p className="text-sm text-slate-600 mt-1">
              Saving {activeFilterCount} active {activeFilterCount === 1 ? "filter" : "filters"}
            </p>
          )}
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-4">
          {/* Name Input */}
          <div>
            <label htmlFor="filter-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Filter Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="filter-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Urgent tasks this week"
              maxLength={50}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 transition-[border-color,box-shadow] duration-[var(--motion-d1)]"
            />
            <div className="flex justify-between mt-1">
              <p className="text-xs text-slate-500">
                {name.length > 0 && (
                  <span className={name.length > 50 ? "text-red-500" : ""}>
                    {name.length}/50 characters
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Description Input (Optional) */}
          <div>
            <label htmlFor="filter-description" className="block text-sm font-medium text-slate-700 mb-1.5">
              Description <span className="text-slate-400 text-xs">(optional)</span>
            </label>
            <textarea
              id="filter-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a brief description..."
              rows={3}
              maxLength={200}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 resize-none transition-[border-color,box-shadow] duration-[var(--motion-d1)]"
            />
          </div>

          {/* Custom Date Info Banner */}
          {((mode === "create" && filterControls?.filters.dateFilter === "custom") ||
            (mode === "edit" && editedFilterState?.dateFilter === "custom")) && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-900">Custom dates cannot be saved</p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Custom date ranges are time-sensitive and will be excluded from this saved filter.
                </p>
              </div>
            </div>
          )}

          {/* Filter Preview Section - Show in both create and edit modes */}
          {((mode === "create" && filterControls) || (mode === "edit" && editedFilterState)) && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-slate-700">
                  Filters to Save
                </label>
                <span className="px-2 py-0.5 text-xs font-medium bg-indigo-50 text-indigo-700 rounded-full">
                  {currentFilterCount}
                </span>
              </div>
              {currentFilterCount > 0 ? (
                <div className="max-h-[200px] overflow-y-auto p-3 border border-slate-200 rounded-lg bg-slate-50">
                  <div className="flex flex-wrap gap-2">
                    {mode === "create" && filterControls ? (
                      <FilterChips
                        filterControls={filterControls}
                        statuses={statuses}
                        projects={projects}
                        members={members}
                        userDoc={userDoc}
                      />
                    ) : mode === "edit" && editedFilterState ? (
                      <EditModeFilterChips
                        filterState={editedFilterState}
                        onUpdateFilterState={setEditedFilterState}
                        statuses={statuses}
                        projects={projects}
                        members={members}
                        userDoc={userDoc}
                      />
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="p-4 border border-slate-200 rounded-lg bg-slate-50 text-center">
                  <p className="text-sm text-slate-500">No active filters to save</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            onClick={handleClose}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 rounded-lg transition-[background-color] duration-[var(--motion-d1)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!isValid || loading}
            className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg active:scale-[0.98] transition-[background-color,transform] duration-[var(--motion-d1)] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            {loading
              ? (mode === "edit" ? "Updating..." : "Saving...")
              : (mode === "edit" ? "Update Filter" : "Save Filter")
            }
          </button>
        </div>
      </div>

      {/* Animations */}
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  )
}

/* ---------- Helper Components ---------- */

// Quick filter labels mapping
const quickFilterLabels: Record<QuickFilterPreset, string> = {
  my_tasks: "My Tasks",
  unassigned: "Unassigned",
  due_this_week: "Due This Week",
  overdue: "Past Due",
  high_priority: "Urgent"
}

// Color labels and classes
const colorLabels: Record<string, string> = {
  rose: "Rose",
  sky: "Sky",
  emerald: "Emerald",
  amber: "Amber",
  violet: "Violet",
  orange: "Orange"
}

const colorClasses: Record<string, string> = {
  rose: "bg-rose-200",
  sky: "bg-sky-200",
  emerald: "bg-emerald-200",
  amber: "bg-amber-200",
  violet: "bg-violet-200",
  orange: "bg-orange-200"
}

// Helper function to format dates
function formatDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

/* ---------- FilterChips Component ---------- */
type FilterChipsProps = {
  filterControls: UseTaskFiltersReturn
  statuses: StatusDefinition[]
  projects: ProjectDoc[]
  members: MemberDoc[]
  userDoc: any
}

function FilterChips({ filterControls, statuses, projects, members, userDoc }: FilterChipsProps) {
  const { filters } = filterControls

  return (
    <>
      {/* Search Query Chip */}
      {filters.searchQuery && (
        <Chip onRemove={filterControls.clearSearch}>
          {filters.searchQuery}
        </Chip>
      )}

      {/* Quick Filter Chips */}
      {filters.quickFilters.map((preset) => (
        <Chip
          key={preset}
          onRemove={() => filterControls.toggleQuickFilter(preset)}
        >
          {quickFilterLabels[preset]}
        </Chip>
      ))}

      {/* Hierarchical Project-Status Filter Chips */}
      {filters.filterMode === "hierarchical" && filters.hierarchicalFilters.length > 0 && (
        <>
          {filters.hierarchicalFilters.flatMap((combo) => {
            const project = projects.find((p) => p.id === combo.projectId)
            const projectName = project?.name || "Unknown"

            if (combo.statuses.length === 0) {
              return (
                <Chip
                  key={`${combo.projectId}-all`}
                  onRemove={() => filterControls.toggleProjectStatusCombo(combo.projectId)}
                >
                  {projectName} → All
                </Chip>
              )
            }

            return combo.statuses.map((statusId) => {
              const statusDef = project?.statuses?.find((s) => s.id === statusId)
              const statusLabel = statusDef?.label || statusId.replace("_", " ")

              return (
                <Chip
                  key={`${combo.projectId}-${statusId}`}
                  onRemove={() => filterControls.toggleProjectStatusCombo(combo.projectId, statusId)}
                >
                  {projectName} → {statusLabel}
                </Chip>
              )
            })
          })}
        </>
      )}

      {/* Status Filter Chip - Legacy mode only */}
      {filters.filterMode === "legacy" && filters.statusFilter.length > 0 && (
        <Chip
          onRemove={() => {
            filters.statusFilter.forEach((s) => filterControls.toggleStatus(s))
          }}
        >
          Status: {filters.statusFilter
            .map((statusId) => {
              const statusDef = statuses.find((s) => s.id === statusId)
              return statusDef?.label || statusId.replace("_", " ")
            })
            .join(", ")}
        </Chip>
      )}

      {/* Priority Filter Chip */}
      {filters.priorityFilter.length > 0 && (
        <Chip
          onRemove={() => {
            filters.priorityFilter.forEach((p) => filterControls.togglePriority(p))
          }}
        >
          Priority: {filters.priorityFilter.join(", ")}
        </Chip>
      )}

      {/* Assignee Filter Chip */}
      {filters.assigneeFilter.length > 0 && (
        <Chip
          onRemove={() => {
            filters.assigneeFilter.forEach((id) => filterControls.toggleAssignee(id))
          }}
        >
          {filters.assigneeFilter
            .map((id) => {
              if (id === userDoc?.uid) return "Me"
              const member = members.find((m) => m.userId === id)
              return member?.displayName || member?.email || "Unknown"
            })
            .join(", ")}
        </Chip>
      )}

      {/* Project Filter Chip - Legacy mode only */}
      {filters.filterMode === "legacy" && filters.projectFilter.length > 0 && (
        <Chip
          onRemove={() => {
            filters.projectFilter.forEach((id) => filterControls.toggleProject(id))
          }}
        >
          Projects: {filters.projectFilter
            .map((id) => {
              const project = projects.find((p) => p.id === id)
              return project?.name || "Unknown"
            })
            .join(", ")}
        </Chip>
      )}

      {/* Tag Filter Chip */}
      {filters.tagFilter.length > 0 && (
        <Chip
          onRemove={() => {
            filters.tagFilter.forEach((tag) => filterControls.toggleTag(tag))
          }}
        >
          {filters.tagFilter.join(", ")}
        </Chip>
      )}

      {/* Color Filter Chip */}
      {filters.colorFilter.length > 0 && (
        <Chip
          onRemove={() => {
            filters.colorFilter.forEach((color) => filterControls.toggleColor(color))
          }}
        >
          <span className="flex items-center gap-1">
            <span>Colors:</span>
            {filters.colorFilter.map((c, idx) => (
              <span key={c} className="flex items-center gap-1">
                {idx > 0 && <span className="text-slate-400">,</span>}
                <span className={`inline-block w-2 h-2 rounded-full ${colorClasses[c] || 'bg-slate-400'}`} />
                <span>{colorLabels[c] || c}</span>
              </span>
            ))}
          </span>
        </Chip>
      )}

      {/* Date Filter Chip */}
      {filters.dateFilter !== "any" && (
        <Chip onRemove={() => filterControls.setDateFilter("any")}>
          {filters.dateFilter === "today" && "Due Today"}
          {filters.dateFilter === "this_week" && "This Week"}
          {filters.dateFilter === "overdue" && "Past Due"}
          {filters.dateFilter === "custom" && (
            filters.customDateRange?.start
              ? `Due Date: ${formatDate(filters.customDateRange.start)}`
              : "Custom Date Range"
          )}
        </Chip>
      )}

      {/* Task Attributes Filter Chips */}
      {filters.hasSubtasks !== null && (
        <Chip onRemove={() => filterControls.setHasSubtasks(null)}>
          Has Subtasks
        </Chip>
      )}

      {filters.hasLinks !== null && (
        <Chip onRemove={() => filterControls.setHasLinks(null)}>
          Has Links
        </Chip>
      )}

      {filters.hasEmails !== null && (
        <Chip onRemove={() => filterControls.setHasEmails(null)}>
          Has Emails
        </Chip>
      )}
    </>
  )
}

/* ---------- Chip Component ---------- */
type ChipProps = {
  children: React.ReactNode
  onRemove: () => void
}

function Chip({ children, onRemove }: ChipProps) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white ring-1 ring-slate-300 text-xs text-slate-700 px-2.5 py-1 whitespace-nowrap">
      {children}
      <button
        onClick={onRemove}
        className="grid place-items-center rounded-md p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 active:scale-95 transition-all duration-[120ms]"
        aria-label="Remove filter"
      >
        ×
      </button>
    </span>
  )
}

/* ---------- EditModeFilterChips Component ---------- */
type EditModeFilterChipsProps = {
  filterState: TaskFilterState
  onUpdateFilterState: (state: TaskFilterState) => void
  statuses: StatusDefinition[]
  projects: ProjectDoc[]
  members: MemberDoc[]
  userDoc: any
}

function EditModeFilterChips({
  filterState,
  onUpdateFilterState,
  statuses,
  projects,
  members,
  userDoc
}: EditModeFilterChipsProps) {
  // Helper function to update filter state
  const updateFilter = (updates: Partial<TaskFilterState>) => {
    onUpdateFilterState({ ...filterState, ...updates })
  }

  return (
    <>
      {/* Search Query Chip */}
      {filterState.searchQuery && (
        <Chip onRemove={() => updateFilter({ searchQuery: "" })}>
          {filterState.searchQuery}
        </Chip>
      )}

      {/* Quick Filter Chips */}
      {filterState.quickFilters.map((preset) => (
        <Chip
          key={preset}
          onRemove={() => {
            updateFilter({
              quickFilters: filterState.quickFilters.filter((f) => f !== preset)
            })
          }}
        >
          {quickFilterLabels[preset]}
        </Chip>
      ))}

      {/* Hierarchical Project-Status Filter Chips */}
      {filterState.filterMode === "hierarchical" && filterState.hierarchicalFilters.length > 0 && (
        <>
          {filterState.hierarchicalFilters.flatMap((combo) => {
            const project = projects.find((p) => p.id === combo.projectId)
            const projectName = project?.name || "Unknown"

            if (combo.statuses.length === 0) {
              return (
                <Chip
                  key={`${combo.projectId}-all`}
                  onRemove={() => {
                    updateFilter({
                      hierarchicalFilters: filterState.hierarchicalFilters.filter(
                        (f) => f.projectId !== combo.projectId
                      )
                    })
                  }}
                >
                  {projectName} → All
                </Chip>
              )
            }

            return combo.statuses.map((statusId) => {
              const statusDef = project?.statuses?.find((s) => s.id === statusId)
              const statusLabel = statusDef?.label || statusId.replace("_", " ")

              return (
                <Chip
                  key={`${combo.projectId}-${statusId}`}
                  onRemove={() => {
                    const updatedCombos = filterState.hierarchicalFilters.map((f) => {
                      if (f.projectId === combo.projectId) {
                        const newStatuses = f.statuses.filter((s) => s !== statusId)
                        return newStatuses.length > 0 ? { ...f, statuses: newStatuses } : null
                      }
                      return f
                    }).filter((f) => f !== null) as typeof filterState.hierarchicalFilters
                    updateFilter({ hierarchicalFilters: updatedCombos })
                  }}
                >
                  {projectName} → {statusLabel}
                </Chip>
              )
            })
          })}
        </>
      )}

      {/* Status Filter Chip - Legacy mode only */}
      {filterState.filterMode === "legacy" && filterState.statusFilter.length > 0 && (
        <Chip
          onRemove={() => updateFilter({ statusFilter: [] })}
        >
          Status: {filterState.statusFilter
            .map((statusId) => {
              const statusDef = statuses.find((s) => s.id === statusId)
              return statusDef?.label || statusId.replace("_", " ")
            })
            .join(", ")}
        </Chip>
      )}

      {/* Priority Filter Chip */}
      {filterState.priorityFilter.length > 0 && (
        <Chip
          onRemove={() => updateFilter({ priorityFilter: [] })}
        >
          Priority: {filterState.priorityFilter.join(", ")}
        </Chip>
      )}

      {/* Assignee Filter Chip */}
      {filterState.assigneeFilter.length > 0 && (
        <Chip
          onRemove={() => updateFilter({ assigneeFilter: [] })}
        >
          {filterState.assigneeFilter
            .map((id) => {
              if (id === userDoc?.uid) return "Me"
              const member = members.find((m) => m.userId === id)
              return member?.displayName || member?.email || "Unknown"
            })
            .join(", ")}
        </Chip>
      )}

      {/* Project Filter Chip - Legacy mode only */}
      {filterState.filterMode === "legacy" && filterState.projectFilter.length > 0 && (
        <Chip
          onRemove={() => updateFilter({ projectFilter: [] })}
        >
          Projects: {filterState.projectFilter
            .map((id) => {
              const project = projects.find((p) => p.id === id)
              return project?.name || "Unknown"
            })
            .join(", ")}
        </Chip>
      )}

      {/* Tag Filter Chip */}
      {filterState.tagFilter.length > 0 && (
        <Chip
          onRemove={() => updateFilter({ tagFilter: [] })}
        >
          {filterState.tagFilter.join(", ")}
        </Chip>
      )}

      {/* Color Filter Chip */}
      {filterState.colorFilter.length > 0 && (
        <Chip
          onRemove={() => updateFilter({ colorFilter: [] })}
        >
          <span className="flex items-center gap-1">
            <span>Colors:</span>
            {filterState.colorFilter.map((c, idx) => (
              <span key={c} className="flex items-center gap-1">
                {idx > 0 && <span className="text-slate-400">,</span>}
                <span className={`inline-block w-2 h-2 rounded-full ${colorClasses[c] || 'bg-slate-400'}`} />
                <span>{colorLabels[c] || c}</span>
              </span>
            ))}
          </span>
        </Chip>
      )}

      {/* Date Filter Chip */}
      {filterState.dateFilter !== "any" && (
        <Chip onRemove={() => updateFilter({ dateFilter: "any", customDateRange: undefined })}>
          {filterState.dateFilter === "today" && "Due Today"}
          {filterState.dateFilter === "this_week" && "This Week"}
          {filterState.dateFilter === "overdue" && "Past Due"}
          {filterState.dateFilter === "custom" && (
            filterState.customDateRange?.start
              ? `Due Date: ${formatDate(filterState.customDateRange.start)}`
              : "Custom Date Range"
          )}
        </Chip>
      )}

      {/* Task Attributes Filter Chips */}
      {filterState.hasSubtasks !== null && (
        <Chip onRemove={() => updateFilter({ hasSubtasks: null })}>
          Has Subtasks
        </Chip>
      )}

      {filterState.hasLinks !== null && (
        <Chip onRemove={() => updateFilter({ hasLinks: null })}>
          Has Links
        </Chip>
      )}

      {filterState.hasEmails !== null && (
        <Chip onRemove={() => updateFilter({ hasEmails: null })}>
          Has Emails
        </Chip>
      )}
    </>
  )
}

/* ---------- Helper Function to Count Filters ---------- */
function countFiltersInState(state: TaskFilterState): number {
  let count = 0

  // Search query
  if (state.searchQuery) count++

  // Quick filters
  count += state.quickFilters.length

  // Hierarchical filters
  if (state.filterMode === "hierarchical") {
    state.hierarchicalFilters.forEach((combo) => {
      if (combo.statuses.length === 0) {
        count++ // "All" statuses for this project
      } else {
        count += combo.statuses.length // Each individual status
      }
    })
  }

  // Legacy filters
  if (state.filterMode === "legacy") {
    if (state.statusFilter.length > 0) count++
    if (state.projectFilter.length > 0) count++
  }

  // Priority filter
  if (state.priorityFilter.length > 0) count++

  // Assignee filter
  if (state.assigneeFilter.length > 0) count++

  // Tag filter
  if (state.tagFilter.length > 0) count++

  // Color filter
  if (state.colorFilter.length > 0) count++

  // Date filter
  if (state.dateFilter !== "any") count++

  // Task attributes
  if (state.hasSubtasks !== null) count++
  if (state.hasLinks !== null) count++
  if (state.hasEmails !== null) count++

  return count
}
