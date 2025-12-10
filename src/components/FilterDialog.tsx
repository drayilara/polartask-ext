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
import type { TagWithColor } from "~/types/tags"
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
  availableTags: TagWithColor[]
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

// Helper to get initials from name or email
function getInitials(name: string | undefined, email: string): string {
  if (name && name.trim()) {
    const parts = name.trim().split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    }
    return parts[0].substring(0, 2).toUpperCase()
  }
  return email.substring(0, 2).toUpperCase()
}

// Helper to generate consistent color from string
function getAvatarColor(str: string): string {
  if (!str) return 'bg-slate-500'  // Fallback for undefined/null

  const colors = [
    'bg-rose-500',
    'bg-sky-500',
    'bg-emerald-500',
    'bg-amber-500',
    'bg-violet-500',
    'bg-orange-500',
    'bg-pink-500',
    'bg-cyan-500',
    'bg-teal-500',
  ]
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colors[Math.abs(hash) % colors.length]
}

export default function FilterDialog({
  open,
  onOpenChange,
  filterControls,
  savedFiltersControl,
  onEditFilter,
  projects,
  members,
  availableTags,
  viewMode = "team",
}: FilterDialogProps) {
  const { showToast } = useToast()
  const [customDate, setCustomDate] = useState<string>("")
  const [deleteConfirm, setDeleteConfirm] = useState<SavedFilter | null>(null)
  const [filterSearch, setFilterSearch] = useState<string>("")
  const [debouncedSearch, setDebouncedSearch] = useState<string>("")

  // Reset search when drawer closes
  useEffect(() => {
    if (!open) {
      setFilterSearch("")
      setDebouncedSearch("")
    }
  }, [open])

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filterSearch.toLowerCase().trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [filterSearch])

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

    // Check if clicking on already active filter - if so, deactivate it
    if (filter.id === savedFiltersControl.activeFilterId) {
      filterControls.clearAllFilters()
      return
    }

    try {
      const validationResult = await savedFiltersControl.applySavedFilter(filter.id)

      if (!validationResult.isValid) {
        showToast({
          type: "error",
          message: "Some filters could not be applied, some references are likely deleted from your workspace."
        })
      }

      // Don't close drawer - only "Apply Filter" button should close it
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
    if (state.hasComments !== null) count++

    return count
  }

  // Filter matching helpers
  const matchesSearch = (text: string, query: string): boolean => {
    return text.toLowerCase().includes(query)
  }

  const getVisibleSavedFilters = useMemo(() => {
    if (!savedFiltersControl || !debouncedSearch) return savedFiltersControl?.savedFilters || []

    return savedFiltersControl.savedFilters.filter(filter => {
      const nameMatch = matchesSearch(filter.name, debouncedSearch)
      const descMatch = filter.description ? matchesSearch(filter.description, debouncedSearch) : false
      return nameMatch || descMatch
    })
  }, [savedFiltersControl?.savedFilters, debouncedSearch])

  const getVisibleQuickFilters = useMemo(() => {
    if (!debouncedSearch) return ["my_tasks", "unassigned", "due_this_week", "overdue", "high_priority"] as const

    return (["my_tasks", "unassigned", "due_this_week", "overdue", "high_priority"] as const).filter(preset =>
      matchesSearch(QUICK_FILTER_LABELS[preset], debouncedSearch)
    )
  }, [debouncedSearch])

  const getVisibleStatuses = useMemo(() => {
    if (!debouncedSearch) return allStatuses

    return allStatuses.filter(status =>
      matchesSearch(status.label, debouncedSearch) || matchesSearch("status", debouncedSearch)
    )
  }, [allStatuses, debouncedSearch])

  const getVisiblePriorities = useMemo(() => {
    if (!debouncedSearch) return ["standard", "priority", "urgent"] as const

    return (["standard", "priority", "urgent"] as const).filter(priority =>
      matchesSearch(PRIORITY_LABELS[priority], debouncedSearch) || matchesSearch("priority", debouncedSearch)
    )
  }, [debouncedSearch])

  const getVisibleMembers = useMemo(() => {
    if (!debouncedSearch) return members

    return members.filter(member => {
      const nameMatch = member.displayName ? matchesSearch(member.displayName, debouncedSearch) : false
      const emailMatch = member.email ? matchesSearch(member.email, debouncedSearch) : false
      const assigneeMatch = matchesSearch("assignee", debouncedSearch) || matchesSearch("assignees", debouncedSearch)
      return nameMatch || emailMatch || assigneeMatch
    })
  }, [members, debouncedSearch])

  // Separate workspace and project tags for grouped display
  const { workspaceTags, projectTags } = useMemo(() => {
    const workspace: TagWithColor[] = []
    const project: TagWithColor[] = []
    availableTags.forEach((tag) => {
      if (tag.scope === "workspace") {
        workspace.push(tag)
      } else {
        project.push(tag)
      }
    })
    return { workspaceTags: workspace, projectTags: project }
  }, [availableTags])

  const getVisibleTags = useMemo(() => {
    if (!debouncedSearch) return availableTags

    return availableTags.filter(tag =>
      matchesSearch(tag.name, debouncedSearch) || matchesSearch("tag", debouncedSearch) || matchesSearch("tags", debouncedSearch)
    )
  }, [availableTags, debouncedSearch])

  // Separate visible tags by scope
  const visibleWorkspaceTags = useMemo(() => {
    return getVisibleTags.filter((t) => t.scope === "workspace")
  }, [getVisibleTags])

  const visibleProjectTags = useMemo(() => {
    return getVisibleTags.filter((t) => t.scope === "project")
  }, [getVisibleTags])

  const showSavedFiltersSection = savedFiltersControl && (debouncedSearch === "" || getVisibleSavedFilters.length > 0 || matchesSearch("saved filters", debouncedSearch))
  const showQuickFiltersSection = viewMode === "team" && (debouncedSearch === "" || getVisibleQuickFilters.length > 0 || matchesSearch("quick filters", debouncedSearch))
  const showStatusSection = viewMode === "team" && (debouncedSearch === "" || getVisibleStatuses.length > 0 || matchesSearch("status", debouncedSearch))
  const showPrioritySection = debouncedSearch === "" || getVisiblePriorities.length > 0 || matchesSearch("priority", debouncedSearch)
  const showAssigneesSection = viewMode === "team" && members.length > 0 && (debouncedSearch === "" || getVisibleMembers.length > 0 || matchesSearch("assignees", debouncedSearch))
  const showTagsSection = availableTags.length > 0 && (debouncedSearch === "" || getVisibleTags.length > 0 || matchesSearch("tags", debouncedSearch))
  const showColorSection = debouncedSearch === "" || matchesSearch("card colors", debouncedSearch) || matchesSearch("color", debouncedSearch)
  const showDateSection = debouncedSearch === "" || matchesSearch("due date", debouncedSearch) || matchesSearch("date", debouncedSearch)
  const showAttributesSection = debouncedSearch === "" || matchesSearch("task attributes", debouncedSearch) || matchesSearch("attributes", debouncedSearch) || matchesSearch("has subtasks", debouncedSearch) || matchesSearch("subtasks", debouncedSearch) || matchesSearch("has links", debouncedSearch) || matchesSearch("links", debouncedSearch) || matchesSearch("has emails", debouncedSearch) || matchesSearch("emails", debouncedSearch) || matchesSearch("has comments", debouncedSearch) || matchesSearch("comments", debouncedSearch) || matchesSearch("has", debouncedSearch)

  const hasAnyResults = showSavedFiltersSection || showQuickFiltersSection || showStatusSection || showPrioritySection || showAssigneesSection || showTagsSection || showColorSection || showDateSection || showAttributesSection

  return (
    <>
      {/* Overlay - only render when open */}
      {open && (
        <div
          className="fixed inset-0 bg-black/30 backdrop-blur-sm transition-opacity duration-300"
          style={{
            zIndex: 9999,
            opacity: open ? 1 : 0,
            pointerEvents: open ? 'auto' : 'none'
          }}
          onClick={() => onOpenChange(false)}
        />
      )}

      {/* Drawer Panel - always mounted, visibility controlled by CSS */}
      <div
        className={`fixed top-0 right-0 h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col transform transition-transform duration-300 ease-in-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{
          width: "min(720px, 80vw)",
          minWidth: "420px",
          zIndex: 10000
        }}
      >
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-800 to-slate-900 px-8 py-6 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-white">Filters</h2>
              {filterControls.activeFilterCount > 0 && (
                <span className="px-3 py-1 bg-indigo-500 text-white text-sm font-bold rounded-full">
                  {filterControls.activeFilterCount}
                </span>
              )}
            </div>
            <button
              onClick={() => onOpenChange(false)}
              className="text-slate-300 hover:text-white transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-6 pt-6 pb-6">
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-5px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .filter-pill {
          transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .filter-pill:hover {
          transform: translateY(-1px);
        }

        .filter-pill:active {
          transform: translateY(0);
        }

        .color-filter-button {
          transition: all 0.2s ease;
        }

        .color-filter-button:hover {
          transform: scale(1.1);
        }

        .section-fade-in {
          animation: fadeIn 0.3s ease-out;
        }
      `}</style>
      <div className="space-y-6">
        {/* Search Input */}
        <div className="sticky top-0 z-20 pb-4 -mt-2">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder="Search filters..."
              className="w-full pl-11 pr-10 py-3 bg-white border-2 border-slate-200 rounded-xl text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all"
            />
            {filterSearch && (
              <button
                onClick={() => {
                  setFilterSearch("")
                  setDebouncedSearch("")
                }}
                className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          {debouncedSearch && (
            <p className="mt-2 text-xs text-slate-500 px-1">
              Searching for "{debouncedSearch}"
            </p>
          )}
        </div>

        {/* Empty State */}
        {debouncedSearch && !hasAnyResults && (
          <div className="text-center py-12 bg-slate-50 rounded-xl border-2 border-slate-200">
            <svg
              className="w-12 h-12 mx-auto text-slate-300 mb-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-base font-semibold text-slate-700 mb-1">No filters found</p>
            <p className="text-sm text-slate-500">
              Try a different search term or{" "}
              <button
                onClick={() => {
                  setFilterSearch("")
                  setDebouncedSearch("")
                }}
                className="text-indigo-600 hover:text-indigo-700 font-medium underline"
              >
                clear search
              </button>
            </p>
          </div>
        )}

        {/* Saved Filters Section */}
        {showSavedFiltersSection && savedFiltersControl && (
          <>
            <div className="section-fade-in">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 mb-1">
                    Saved Filters
                  </h3>
                  <p className="text-sm text-slate-500">
                    One-click presets for your most used filters
                  </p>
                </div>
              </div>

              {savedFiltersControl.loading ? (
                <div className="text-center py-4 text-sm text-slate-500">
                  Loading...
                </div>
              ) : getVisibleSavedFilters.length === 0 && !debouncedSearch ? (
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
              ) : getVisibleSavedFilters.length > 0 ? (
                <>
                  <div className="space-y-2">
                    {getVisibleSavedFilters.map((filter) => {
                      const filterCount = countActiveFilters(filter)
                      const isActive = filter.id === savedFiltersControl.activeFilterId

                      return (
                        <button
                          key={filter.id}
                          onClick={() => handleApplySavedFilter(filter)}
                          className={cn(
                            "group w-full flex items-center justify-between rounded-xl border-2 px-5 py-4 text-left transition-all",
                            isActive
                              ? "border-indigo-300 bg-gradient-to-r from-indigo-50 to-blue-50 shadow-sm"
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
                                <span className="text-base font-semibold text-slate-900 truncate">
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
                                "text-sm px-3 py-1 rounded-full border font-medium transition-colors",
                                isActive
                                  ? "border-indigo-300 text-slate-600 bg-white group-hover:border-indigo-300"
                                  : "border-slate-200 text-slate-600 bg-white group-hover:border-indigo-300"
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
                  <div className="pt-3 mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                    <span>Saved filters are personal and sync across devices, scoped to the current view: {viewMode === "team" ? "Team" : "My Tasks"}</span>
                  </div>
                </>
              ) : null}
            </div>

            {showSavedFiltersSection && <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />}
          </>
        )}

            {/* Quick Filters - Team view only */}
            {showQuickFiltersSection && (
              <>
                <div className="section-fade-in" style={{ animationDelay: '0.05s' }}>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Quick Filters</h3>
                  <div className="flex flex-wrap gap-2">
                    {getVisibleQuickFilters.map((preset) => {
                      const isActive = filterControls.isQuickFilterActive(preset)
                      return (
                        <button
                          key={preset}
                          onClick={() => filterControls.toggleQuickFilter(preset)}
                          className={cn(
                            "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                            isActive
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          )}
                        >
                          {isActive && (
                            <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {QUICK_FILTER_LABELS[preset]}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            )}

            {/* Status / Projects & Status - conditional based on view */}
            {viewMode === "my-tasks" ? (
              <>
                <HierarchicalProjectStatusPills
                  filterControls={filterControls}
                  projects={projects}
                />
                <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            ) : showStatusSection ? (
              <>
                <div className="section-fade-in" style={{ animationDelay: '0.1s' }}>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Status</h3>
                  <div className="flex flex-wrap gap-2">
                    {getVisibleStatuses.map((status) => {
                      const isActive = filterControls.filters.statusFilter.includes(status.id)
                      return (
                        <button
                          key={status.id}
                          onClick={() => filterControls.toggleStatus(status.id)}
                          className={cn(
                            "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                            isActive
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          )}
                        >
                          {isActive && (
                            <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {status.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            ) : null}

            {/* Priority */}
            {showPrioritySection && (
              <>
            <div className="section-fade-in" style={{ animationDelay: '0.15s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Priority</h3>
              <div className="flex flex-wrap gap-2">
                {getVisiblePriorities.map((priority) => {
                  const isActive = filterControls.filters.priorityFilter.includes(priority)
                  return (
                    <button
                      key={priority}
                      onClick={() => filterControls.togglePriority(priority)}
                      className={cn(
                        "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                        isActive
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                          : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      )}
                    >
                      {isActive && (
                        <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                      {PRIORITY_LABELS[priority]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            )}

            {/* Assignees - Team view only */}
            {showAssigneesSection && (
              <>
                <div className="section-fade-in" style={{ animationDelay: '0.2s' }}>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Assignees</h3>
                  <div className="flex flex-wrap gap-2">
                    {getVisibleMembers.map((member) => {
                      const isActive = filterControls.filters.assigneeFilter.includes(member.userId)
                      const initials = getInitials(member.displayName, member.email || '')
                      const avatarColor = getAvatarColor(member.userId)
                      // customPhotoURL takes precedence over photoURL
                      const photoUrl = member.customPhotoURL || member.photoURL

                      return (
                        <button
                          key={member.userId}
                          onClick={() => filterControls.toggleAssignee(member.userId)}
                          className={cn(
                            "filter-pill px-3 py-2 pr-5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer inline-flex items-center gap-2",
                            isActive
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          )}
                        >
                          {photoUrl ? (
                            // Show photo if available
                            <img
                              src={photoUrl}
                              alt={member.displayName || member.email}
                              className="w-6 h-6 rounded-full object-cover"
                            />
                          ) : (
                            // Show initials as fallback
                            <div className={cn(
                              "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white",
                              isActive ? "bg-white/20" : avatarColor
                            )}>
                              {initials}
                            </div>
                          )}
                          {isActive && (
                            <svg className="w-4 h-4 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {member.displayName || member.email}
                          {member.isBoardOnly && (
                            <span className={cn(
                              "text-[9px] px-1.5 py-0.5 rounded font-medium ml-1",
                              isActive ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700"
                            )}>
                              Board
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            )}

            {/* Tags */}
            {showTagsSection && (
              <>
                <div className="section-fade-in" style={{ animationDelay: '0.25s' }}>
                  <h3 className="text-lg font-bold text-slate-900 mb-4">Tags</h3>

                  {/* Workspace Tags */}
                  {visibleWorkspaceTags.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Workspace</p>
                      <div className="flex flex-wrap gap-2">
                        {visibleWorkspaceTags.map((tag) => {
                          const isActive = filterControls.filters.tagFilter.includes(tag.name)
                          const color = tag.color
                          return (
                            <button
                              key={`workspace-${tag.name}`}
                              onClick={() => filterControls.toggleTag(tag.name)}
                              className={cn(
                                "filter-pill px-4 py-2 rounded-full text-sm font-medium border-2 transition-all cursor-pointer inline-flex items-center gap-1.5",
                                isActive && "ring-2 ring-offset-1 scale-105"
                              )}
                              style={{
                                backgroundColor: color.bgHex,
                                color: color.textHex,
                                borderColor: isActive ? color.hex : color.borderHex,
                                ...(isActive && { boxShadow: `0 4px 14px -3px ${color.hex}40`, ringColor: color.hex })
                              }}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                style={{ backgroundColor: color.hex }}
                              />
                              {isActive && (
                                <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                              {tag.name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Project Tags */}
                  {visibleProjectTags.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">Board</p>
                      <div className="flex flex-wrap gap-2">
                        {visibleProjectTags.map((tag) => {
                          const isActive = filterControls.filters.tagFilter.includes(tag.name)
                          const color = tag.color
                          return (
                            <button
                              key={`project-${tag.name}`}
                              onClick={() => filterControls.toggleTag(tag.name)}
                              className={cn(
                                "filter-pill px-4 py-2 rounded-full text-sm font-medium border-2 transition-all cursor-pointer inline-flex items-center gap-1.5",
                                isActive && "ring-2 ring-offset-1 scale-105"
                              )}
                              style={{
                                backgroundColor: color.bgHex,
                                color: color.textHex,
                                borderColor: isActive ? color.hex : color.borderHex,
                                ...(isActive && { boxShadow: `0 4px 14px -3px ${color.hex}40`, ringColor: color.hex })
                              }}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                style={{ backgroundColor: color.hex }}
                              />
                              {isActive && (
                                <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                              {tag.name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            )}

            {/* Card Colors */}
            {showColorSection && (
              <>
            <div className="section-fade-in" style={{ animationDelay: '0.3s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Card Colors</h3>
              <div className="flex gap-3">
                {COLOR_PALETTE.map((color) => {
                  const isActive = filterControls.filters.colorFilter.includes(color.id)

                  // Define ring colors based on color ID
                  const ringColors: Record<string, string> = {
                    rose: 'ring-rose-500',
                    sky: 'ring-sky-500',
                    emerald: 'ring-emerald-500',
                    amber: 'ring-amber-500',
                    violet: 'ring-violet-500',
                    orange: 'ring-orange-500'
                  }

                  return (
                    <button
                      key={color.id}
                      onClick={() => filterControls.toggleColor(color.id)}
                      className={cn(
                        "color-filter-button w-14 h-14 rounded-full flex items-center justify-center transition-all",
                        isActive
                          ? `ring-4 ${ringColors[color.id] || 'ring-slate-500'} scale-110`
                          : "hover:shadow-lg"
                      )}
                      style={{ backgroundColor: color.hex }}
                      title={`Color ${color.id}`}
                    >
                      {isActive && (
                        <svg
                          className="w-6 h-6 text-white drop-shadow-lg"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                          strokeWidth={3}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            )}

            {/* Due Date */}
            {showDateSection && (
              <>
            <div className="section-fade-in" style={{ animationDelay: '0.35s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Due Date</h3>
              <div className="flex items-center gap-3">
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
                    "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                    filterControls.filters.dateFilter === "today"
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {filterControls.filters.dateFilter === "today" && (
                    <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Due Today
                </button>

                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => handleDateInputChange(e.target.value)}
                  className="px-4 py-2.5 border-2 border-slate-200 rounded-full text-sm font-medium text-slate-700 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all cursor-pointer"
                  placeholder="Choose Date"
                />
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />
              </>
            )}

            {/* Task Attributes */}
            {showAttributesSection && (
              <>
            <div className="section-fade-in" style={{ animationDelay: '0.4s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Task Attributes</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() =>
                    filterControls.setHasSubtasks(
                      filterControls.filters.hasSubtasks === true ? null : true
                    )
                  }
                  className={cn(
                    "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                    filterControls.filters.hasSubtasks === true
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {filterControls.filters.hasSubtasks === true && (
                    <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Has Subtasks
                </button>
                <button
                  onClick={() =>
                    filterControls.setHasLinks(
                      filterControls.filters.hasLinks === true ? null : true
                    )
                  }
                  className={cn(
                    "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                    filterControls.filters.hasLinks === true
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {filterControls.filters.hasLinks === true && (
                    <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Has Links
                </button>
                <button
                  onClick={() =>
                    filterControls.setHasEmails(
                      filterControls.filters.hasEmails === true ? null : true
                    )
                  }
                  className={cn(
                    "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                    filterControls.filters.hasEmails === true
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {filterControls.filters.hasEmails === true && (
                    <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Has Emails
                </button>
                <button
                  onClick={() =>
                    filterControls.setHasComments(
                      filterControls.filters.hasComments === true ? null : true
                    )
                  }
                  className={cn(
                    "filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all cursor-pointer",
                    filterControls.filters.hasComments === true
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                      : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {filterControls.filters.hasComments === true && (
                    <svg className="w-4 h-4 inline mr-1.5 mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Has Comments
                </button>
              </div>
            </div>
              </>
            )}
          </div>
          </div>

          {/* Fixed Footer */}
          <div className="flex-shrink-0 bg-gradient-to-t from-white via-white to-white/95 px-8 py-4 border-t-2 border-slate-200 flex items-center justify-end gap-3">
            <button
              onClick={handleClearAll}
              className="px-6 py-3 bg-white border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition-all"
            >
              Clear All Filters
            </button>
            <button
              onClick={() => onOpenChange(false)}
              className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-xl hover:shadow-indigo-600/40 flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Apply Filter
            </button>
          </div>
        </div>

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
