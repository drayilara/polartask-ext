import { useState, useMemo, useEffect } from "react"
import { Drawer } from "./Drawer"
import HierarchicalProjectStatusPills from "./HierarchicalProjectStatusPills"
import ConfirmDialog from "./ConfirmDialog"
import { cn } from "~/utils/cn"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { UseSavedFiltersReturn } from "~/hooks/useSavedFilters"
import type { SavedFilter } from "~/types/filters"
import type { ProjectDoc, WorkspaceMemberDoc, StatusDefinition } from "~/utils/db"
import { DEFAULT_STATUSES } from "~/utils/db"
import { getTagColor } from "~/utils/tagColors"
import { useToast } from "~/hooks/useToast"
import { Pencil, Trash2 } from "lucide-react"

type FilterDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  filterControls: UseTaskFiltersReturn
  savedFiltersControl?: UseSavedFiltersReturn
  onEditFilter?: (filter: SavedFilter) => void
  projects: ProjectDoc[]
  members: WorkspaceMemberDoc[]
  workspaceTags: string[]
  viewMode?: "team" | "my-tasks"
}

// Color palette mapping for swatches
const COLOR_PALETTE = [
  { id: "rose", hex: "#fecdd3" },
  { id: "sky", hex: "#bae6fd" },
  { id: "emerald", hex: "#bbf7d0" },
  { id: "amber", hex: "#fef3c7" },
  { id: "violet", hex: "#ede9fe" },
  { id: "orange", hex: "#fed7aa" },
]

const QUICK_FILTER_LABELS: Record<string, string> = {
  my_tasks: "My Tasks",
  unassigned: "Unassigned",
  due_this_week: "Due This Week",
  overdue: "Past Due",
  high_priority: "Urgent",
}

const PRIORITY_LABELS: Record<string, string> = {
  standard: "Standard",
  priority: "Priority",
  urgent: "Urgent",
}

// Helper to capitalize first letter of a string
function capitalizeFirst(str: string): string {
  if (!str) return str
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export default function FilterDialog({
  open,
  onOpenChange,
  filterControls,
  savedFiltersControl,
  onEditFilter,
  projects,
  members,
  workspaceTags,
  viewMode = "team",
}: FilterDialogProps) {
  const { showToast } = useToast()
  const [customDate, setCustomDate] = useState<string>("")
  const [isVisible, setIsVisible] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<SavedFilter | null>(null)

  // Progressive visibility for smooth animation
  useEffect(() => {
    if (open) {
      // Wait for mount, then trigger CSS transition
      requestAnimationFrame(() => {
        setIsVisible(true)
      })
    } else {
      setIsVisible(false)
    }
  }, [open])

  // Collect all unique statuses from all projects
  const allStatuses = useMemo(() => {
    const statusMap = new Map<string, StatusDefinition>()
    projects.forEach((project) => {
      const statuses = project.statuses ?? DEFAULT_STATUSES
      statuses.forEach((status) => {
        if (!statusMap.has(status.id)) {
          statusMap.set(status.id, status)
        }
      })
    })
    return Array.from(statusMap.values()).sort((a, b) => a.order - b.order)
  }, [projects])

  const handleClearAll = () => {
    filterControls.clearAllFilters()
    setCustomDate("")
  }

  const handleDateInputChange = (dateString: string) => {
    setCustomDate(dateString)
    if (dateString) {
      const date = new Date(dateString)
      filterControls.setDateFilter("custom", { start: date, end: date })
    } else {
      filterControls.setDateFilter("any")
    }
  }

  // Saved filters handlers
  const handleApplySavedFilter = async (filter: SavedFilter) => {
    if (!savedFiltersControl) return

    try {
      const validationResult = await savedFiltersControl.applySavedFilter(filter.id)

      if (!validationResult.isValid) {
        showToast({
          type: "error",
          message: "Some filters could not be applied, some references are likely deleted from your workspace."
        })
      }

      // Close dialog after applying filter
      onOpenChange(false)
    } catch (error) {
      console.error("Error applying filter:", error)
      showToast({
        type: "error",
        message: "Failed to apply filter"
      })
    }
  }

  const handleDeleteSavedFilter = async (filter: SavedFilter) => {
    if (!savedFiltersControl) return

    try {
      await savedFiltersControl.deleteSavedFilter(filter.id)
      showToast({
        type: "success",
        message: "Filter deleted successfully"
      })
      setDeleteConfirm(null)
    } catch (error) {
      console.error("Error deleting filter:", error)
      showToast({
        type: "error",
        message: "Failed to delete filter"
      })
    }
  }

  const countActiveFilters = (filter: SavedFilter): number => {
    const state = filter.filterState
    let count = 0

    if (state.searchQuery) count++
    count += state.quickFilters.length
    count += state.statusFilter.length
    count += state.priorityFilter.length
    count += state.assigneeFilter.length
    count += state.projectFilter.length
    count += state.tagFilter.length
    count += state.colorFilter.length
    count += state.hierarchicalFilters.length
    if (state.dateFilter !== "any") count++
    if (state.hasSubtasks !== null) count++
    if (state.hasLinks !== null) count++
    if (state.hasEmails !== null) count++

    return count
  }

  if (!open) return null

  return (
    <>
    <Drawer
      isOpen={open}
      isVisible={isVisible}
      onClose={() => onOpenChange(false)}
      title="Filters"
      hideCancelButton={true}
    >
      <div className="space-y-6">
        {/* Saved Filters Section */}
        {savedFiltersControl && (
          <>
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Saved Filters
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    One-click presets for your most used filters
                  </p>
                </div>
              </div>

              {savedFiltersControl.loading ? (
                <div className="text-center py-4 text-sm text-slate-500">
                  Loading...
                </div>
              ) : savedFiltersControl.savedFilters.length === 0 ? (
                <div className="text-center py-6 bg-slate-50 rounded-xl border border-slate-200">
                  <svg
                    className="w-10 h-10 mx-auto text-slate-300 mb-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                    />
                  </svg>
                  <p className="text-sm text-slate-600 font-medium">No saved filters yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Apply filters and click "Save Filter" to save them
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    {savedFiltersControl.savedFilters.map((filter) => {
                      const filterCount = countActiveFilters(filter)
                      const isActive = filter.id === savedFiltersControl.activeFilterId

                      return (
                        <button
                          key={filter.id}
                          onClick={() => handleApplySavedFilter(filter)}
                          className={cn(
                            "group w-full flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all duration-[var(--motion-d2)]",
                            isActive
                              ? "border-indigo-400 bg-indigo-50/50 shadow-sm"
                              : "border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Active indicator bar */}
                            <span
                              className={cn(
                                "h-7 w-0.5 rounded-full transition-all duration-[var(--motion-d2)]",
                                isActive
                                  ? "bg-indigo-500"
                                  : "bg-transparent group-hover:bg-slate-300"
                              )}
                            />

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-sm font-medium text-slate-900 truncate">
                                  {capitalizeFirst(filter.name)}
                                </span>
                                {isActive && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-700 border border-indigo-400/40 uppercase tracking-wide font-medium">
                                    Active
                                  </span>
                                )}
                              </div>
                              {filter.description && (
                                <p className="text-[11px] text-slate-500 truncate">
                                  {filter.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pl-3 flex-shrink-0">
                            {/* Filter count badge */}
                            <span
                              className={cn(
                                "text-[11px] px-2 py-0.5 rounded-full border font-medium transition-colors duration-[var(--motion-d1)]",
                                isActive
                                  ? "border-indigo-500/60 text-indigo-700 bg-indigo-100/60"
                                  : "border-slate-300 text-slate-600 bg-slate-100 group-hover:border-slate-400"
                              )}
                            >
                              {filterCount} {filterCount === 1 ? "filter" : "filters"}
                            </span>

                            {/* Action buttons (appear on hover) */}
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-[var(--motion-d1)]">
                              {/* Edit Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onEditFilter?.(filter)
                                }}
                                className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                                title="Edit filter"
                                aria-label="Edit filter"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>

                              {/* Delete Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setDeleteConfirm(filter)
                                }}
                                className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                                title="Delete filter"
                                aria-label="Delete filter"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Info Footer */}
                  <div className="pt-3 mt-2 border-t border-slate-200">
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
                      Saved filters are personal and sync across devices, scoped to the current view: {viewMode === "team" ? "Team" : "My Tasks"}
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="border-t border-slate-200" />
          </>
        )}

            {/* Quick Filters - Team view only */}
            {viewMode === "team" && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Quick Filters
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {(
                      ["my_tasks", "unassigned", "due_this_week", "overdue", "high_priority"] as const
                    ).map((preset) => (
                      <button
                        key={preset}
                        onClick={() => filterControls.toggleQuickFilter(preset)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                          filterControls.isQuickFilterActive(preset)
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {QUICK_FILTER_LABELS[preset]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200" />
              </>
            )}

            {/* Status / Projects & Status - conditional based on view */}
            {viewMode === "my-tasks" ? (
              <>
                <HierarchicalProjectStatusPills
                  filterControls={filterControls}
                  projects={projects}
                />
                <div className="border-t border-slate-200" />
              </>
            ) : (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Status
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {allStatuses.map((status) => (
                      <button
                        key={status.id}
                        onClick={() => filterControls.toggleStatus(status.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                          filterControls.filters.statusFilter.includes(status.id)
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {status.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200" />
              </>
            )}

            {/* Priority */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Priority
              </h3>
              <div className="flex flex-wrap gap-2">
                {(["standard", "priority", "urgent"] as const).map(
                  (priority) => (
                    <button
                      key={priority}
                      onClick={() => filterControls.togglePriority(priority)}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                        filterControls.filters.priorityFilter.includes(priority)
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                      )}
                    >
                      {PRIORITY_LABELS[priority]}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="border-t border-slate-200" />

            {/* Assignees - Team view only */}
            {viewMode === "team" && members.length > 0 && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Assignees
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {members.map((member) => (
                      <button
                        key={member.userId}
                        onClick={() =>
                          filterControls.toggleAssignee(member.userId)
                        }
                        className={cn(
                          "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                          filterControls.filters.assigneeFilter.includes(
                            member.userId
                          )
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                        )}
                      >
                        {member.displayName || member.email}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200" />
              </>
            )}

            {/* Tags */}
            {workspaceTags.length > 0 && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">
                    Tags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {workspaceTags.map((tag) => {
                      const tagColor = getTagColor(tag)
                      return (
                        <button
                          key={tag}
                          onClick={() => filterControls.toggleTag(tag)}
                          className={cn(
                            "inline-flex px-2 py-0.5 text-[11px] rounded-full ring-1 transition-all cursor-pointer",
                            filterControls.filters.tagFilter.includes(tag)
                              ? `${tagColor.bg} ${tagColor.text} ${tagColor.border} ring-2`
                              : `${tagColor.bg} ${tagColor.text} ${tagColor.border} opacity-60 hover:opacity-100`
                          )}
                        >
                          {tag}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-200" />
              </>
            )}

            {/* Card Colors */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Card Colors
              </h3>
              <div className="flex gap-4">
                {COLOR_PALETTE.map((color) => (
                  <button
                    key={color.id}
                    onClick={() => filterControls.toggleColor(color.id)}
                    className={cn(
                      "w-10 h-10 rounded-full border-2 flex items-center justify-center transition-all",
                      filterControls.filters.colorFilter.includes(color.id)
                        ? "border-slate-900 ring-2 ring-offset-2 ring-slate-900"
                        : "border-slate-200 hover:border-slate-300"
                    )}
                    style={{ backgroundColor: color.hex }}
                    title={`Color ${color.id}`}
                  >
                    {filterControls.filters.colorFilter.includes(
                      color.id
                    ) && (
                      <svg
                        className="w-5 h-5 text-white"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200" />

            {/* Due Date */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Due Date
              </h3>
              <div className="flex flex-wrap gap-2 items-center">
                <button
                  onClick={() => {
                    if (filterControls.filters.dateFilter === "today") {
                      filterControls.setDateFilter("any")
                    } else {
                      filterControls.setDateFilter("today")
                    }
                    setCustomDate("")
                  }}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                    filterControls.filters.dateFilter === "today"
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  )}
                >
                  Due Today
                </button>

                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => handleDateInputChange(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-300 rounded-2xl bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow"
                  placeholder="Choose Date"
                />
              </div>
            </div>

            <div className="border-t border-slate-200" />

            {/* Task Attributes */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Task Attributes
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() =>
                    filterControls.setHasSubtasks(
                      filterControls.filters.hasSubtasks === true ? null : true
                    )
                  }
                  className={cn(
                    "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                    filterControls.filters.hasSubtasks === true
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  )}
                >
                  Has Subtasks
                </button>
                <button
                  onClick={() =>
                    filterControls.setHasLinks(
                      filterControls.filters.hasLinks === true ? null : true
                    )
                  }
                  className={cn(
                    "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                    filterControls.filters.hasLinks === true
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  )}
                >
                  Has Links
                </button>
                <button
                  onClick={() =>
                    filterControls.setHasEmails(
                      filterControls.filters.hasEmails === true ? null : true
                    )
                  }
                  className={cn(
                    "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                    filterControls.filters.hasEmails === true
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                  )}
                >
                  Has Emails
                </button>
              </div>
            </div>
          </div>

      {/* Footer */}
      <div className="border-t border-slate-200 mt-6 pt-4 flex justify-center gap-3">
        <button
          onClick={handleClearAll}
          className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
        >
          Clear All Filters
        </button>
        <button
          onClick={() => onOpenChange(false)}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors active:scale-[0.98]"
        >
          Apply Filter
        </button>
      </div>
    </Drawer>

    {/* Delete Confirmation Dialog */}
    {deleteConfirm && (
      <ConfirmDialog
        open={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => handleDeleteSavedFilter(deleteConfirm)}
        title="Delete saved filter"
        entityName={capitalizeFirst(deleteConfirm.name)}
        description="This action cannot be undone."
        confirmText="Delete"
      />
    )}
    </>
  )
}
