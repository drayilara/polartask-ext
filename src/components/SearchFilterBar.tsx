// src/components/SearchFilterBar.tsx
import { useState, useEffect, useRef } from "react"
import { Menu } from "@headlessui/react"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { TaskPriority, TaskStatus, StatusDefinition } from "~/utils/db"
import { DEFAULT_STATUSES } from "~/utils/db"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjects } from "~/hooks/useProjects"
import { track } from "~/utils/analytics"
import Portal from "./Portal"
import HierarchicalProjectStatusFilter from "./HierarchicalProjectStatusFilter"

// Card color options for filtering
const CARD_COLORS = [
  { id: "rose", label: "Rose", bgClass: "bg-rose-50", borderClass: "border-rose-200" },
  { id: "sky", label: "Sky", bgClass: "bg-sky-50", borderClass: "border-sky-200" },
  { id: "emerald", label: "Emerald", bgClass: "bg-emerald-50", borderClass: "border-emerald-200" },
  { id: "amber", label: "Amber", bgClass: "bg-amber-50", borderClass: "border-amber-200" },
  { id: "violet", label: "Violet", bgClass: "bg-violet-50", borderClass: "border-violet-200" },
  { id: "orange", label: "Orange", bgClass: "bg-orange-50", borderClass: "border-orange-200" },
]

type SearchFilterBarProps = {
  filterControls: UseTaskFiltersReturn
  viewMode: "team" | "my-tasks"
  totalTaskCount: number
  filteredTaskCount: number
  availableTags: string[]
  statuses?: StatusDefinition[] // Optional status definitions for dynamic filters
}

export default function SearchFilterBar({
  filterControls,
  viewMode,
  totalTaskCount,
  filteredTaskCount,
  availableTags,
  statuses = DEFAULT_STATUSES // Default to standard 3 statuses
}: SearchFilterBarProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)

  const [searchInput, setSearchInput] = useState(filterControls.filters.searchQuery)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const debounceRef = useRef<NodeJS.Timeout>()
  const lastTrackedSearchRef = useRef<string>("")
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  // Sync searchInput with external filter changes (e.g., "Clear all")
  useEffect(() => {
    setSearchInput(filterControls.filters.searchQuery)
  }, [filterControls.filters.searchQuery])

  // Debounce search query
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      filterControls.setSearchQuery(searchInput)

      // Track search usage only if it's different from last tracked search
      const trimmedSearch = searchInput.trim()
      if (trimmedSearch && userDoc?.activeWorkspaceId && trimmedSearch !== lastTrackedSearchRef.current) {
        track.searchPerformed(userDoc.activeWorkspaceId, trimmedSearch.length)
        lastTrackedSearchRef.current = trimmedSearch
      } else if (!trimmedSearch) {
        // Reset the ref when search is cleared
        lastTrackedSearchRef.current = ""
      }
    }, 300)

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [searchInput, filterControls.setSearchQuery, userDoc?.activeWorkspaceId])

  const handleClearSearch = () => {
    setSearchInput("")
    filterControls.clearSearch()
  }

  const handleToggleQuickFilter = (filterType: string) => {
    const isCurrentlyActive = filterControls.isQuickFilterActive(filterType as any)
    filterControls.toggleQuickFilter(filterType as any)

    // Track quick filter toggle
    if (userDoc?.activeWorkspaceId) {
      track.quickFilterApplied(filterType, userDoc.activeWorkspaceId, !isCurrentlyActive)
    }
  }

  const updatePosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      setPosition({
        top: rect.bottom + 8,
        left: rect.right - 320 // 320px = w-80 (20rem * 16px)
      })
    }
  }

  const isFiltered = filterControls.activeFilterCount > 0

  return (
    <div className="flex items-center gap-2">
      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Find anything..."
          className="min-w-[260px] w-64 pl-9 pr-8 py-1.5 text-sm text-slate-900 placeholder:text-slate-500 border border-slate-200 rounded-2xl bg-white shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white transition-[border-color,box-shadow,background-color] duration-[var(--motion-d1)]"
        />
        {/* Search Icon */}
        <svg
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        {/* Clear Button */}
        {searchInput && (
          <button
            onClick={handleClearSearch}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-md hover:bg-slate-200 active:scale-95 transition-[background-color,transform] duration-[var(--motion-d1)]"
            title="Clear search"
            aria-label="Clear search"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Filter Dropdown */}
      <Menu as="div" className="relative">
        {({ open }) => (
          <>
            <Menu.Button
              ref={buttonRef}
              onClick={updatePosition}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-[transform,background-color] duration-[var(--motion-d1)]"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                />
              </svg>
              Filters
              {filterControls.activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 text-xs font-medium bg-indigo-50 text-indigo-700 rounded-full">
                  {filterControls.activeFilterCount}
                </span>
              )}
            </Menu.Button>

            {open && (
              <Portal>
                <Menu.Items
                  static
                  className="w-80 bg-white rounded-2xl shadow-lg border border-slate-200 py-2 max-h-[450px] overflow-y-auto animate-menu-in"
                  style={{
                    position: 'fixed',
                    top: `${position.top}px`,
                    left: `${position.left}px`,
                    zIndex: 10000
                  }}
                >
          {/* Quick Filters Section */}
          <div className="px-4 py-2">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Quick Filters
            </div>
            <div className="space-y-1.5">
              {/* Hide "My Tasks Only", "Unassigned", "Due This Week", and "Past Due" in My Tasks view (sidebar handles date filtering) */}
              {viewMode === "team" && (
                <>
                  <label className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                    <AnimatedCheckbox
                      checked={filterControls.isQuickFilterActive("my_tasks")}
                      onChange={() => handleToggleQuickFilter("my_tasks")}
                    />
                    <span className="text-sm text-slate-600">My Tasks Only</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                    <AnimatedCheckbox
                      checked={filterControls.isQuickFilterActive("unassigned")}
                      onChange={() => handleToggleQuickFilter("unassigned")}
                    />
                    <span className="text-sm text-slate-600">Unassigned</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                    <AnimatedCheckbox
                      checked={filterControls.isQuickFilterActive("due_this_week")}
                      onChange={() => handleToggleQuickFilter("due_this_week")}
                    />
                    <span className="text-sm text-slate-600">Due This Week</span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                    <AnimatedCheckbox
                      checked={filterControls.isQuickFilterActive("overdue")}
                      onChange={() => handleToggleQuickFilter("overdue")}
                    />
                    <span className="text-sm text-slate-600">Past Due</span>
                  </label>
                </>
              )}
              <label className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                <AnimatedCheckbox
                  checked={filterControls.isQuickFilterActive("high_priority")}
                  onChange={() => handleToggleQuickFilter("high_priority")}
                />
                <span className="text-sm text-slate-600">Urgent</span>
              </label>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-slate-200 my-2" />

          {/* Advanced Filters Toggle */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="w-full px-4 py-2 text-sm text-left hover:bg-slate-50 flex items-center justify-between"
          >
            <span className="font-medium text-slate-600">More filters</span>
            <svg
              className={`w-4 h-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {/* Advanced Filters */}
          {showAdvanced && (
            <div className="px-4 py-2 space-y-4">
              {/* Status Filter - Team View only (My Tasks uses hierarchical filter) */}
              {viewMode === "team" && (
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1.5">Status</div>
                  <div className="space-y-1">
                    {statuses.sort((a, b) => a.order - b.order).map((statusDef) => (
                      <label key={statusDef.id} className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                        <AnimatedCheckbox
                          checked={filterControls.filters.statusFilter.includes(statusDef.id)}
                          onChange={() => filterControls.toggleStatus(statusDef.id)}
                        />
                        <span className="text-sm text-slate-600">{statusDef.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Priority Filter */}
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">Priority</div>
                <div className="space-y-1">
                  {(["standard", "priority", "urgent"] as TaskPriority[]).map((priority) => (
                    <label key={priority} className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                      <AnimatedCheckbox
                        checked={filterControls.filters.priorityFilter.includes(priority)}
                        onChange={() => filterControls.togglePriority(priority)}
                      />
                      <span className="text-sm text-slate-600 capitalize">{priority}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Assignee Filter (Team View only) */}
              {viewMode === "team" && members.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1.5">Assignees</div>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {members.map((member) => (
                      <label key={member.userId} className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                        <AnimatedCheckbox
                          checked={filterControls.filters.assigneeFilter.includes(member.userId)}
                          onChange={() => filterControls.toggleAssignee(member.userId)}
                        />
                        {/* Avatar */}
                        {member.photoURL ? (
                          <img
                            src={member.photoURL}
                            alt={member.displayName || member.email || "User"}
                            className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <div className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[10px] font-medium ring-1 ring-slate-200">
                            {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className="text-sm text-slate-600 truncate">
                          {member.userId === userDoc?.uid
                            ? "Me"
                            : member.displayName || member.email || "Unknown"}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Hierarchical Project-Status Filter (My Tasks View only) */}
              {viewMode === "my-tasks" && projects.length > 0 && (
                <HierarchicalProjectStatusFilter
                  filterControls={filterControls}
                  projects={projects}
                  getProjectStatuses={(projectId) => {
                    const project = projects.find(p => p.id === projectId)
                    return project?.statuses ?? DEFAULT_STATUSES
                  }}
                />
              )}

              {/* Tag Filter */}
              {availableTags.length > 0 && (
                <div>
                  <div className="text-xs font-medium text-slate-500 mb-1.5">Tags</div>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {availableTags.map((tag) => (
                      <label key={tag} className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                        <AnimatedCheckbox
                          checked={filterControls.filters.tagFilter.includes(tag)}
                          onChange={() => filterControls.toggleTag(tag)}
                        />
                        <span className="text-sm text-slate-600">{tag}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Color Filter */}
              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">Card Color</div>
                <div className="space-y-1">
                  {CARD_COLORS.map((color) => (
                    <label key={color.id} className="flex items-center gap-2.5 cursor-pointer hover:bg-indigo-50 px-2 py-1.5 rounded-lg transition-colors duration-[var(--motion-d1)]">
                      <AnimatedCheckbox
                        checked={filterControls.filters.colorFilter.includes(color.id)}
                        onChange={() => filterControls.toggleColor(color.id)}
                      />
                      <div className="flex items-center gap-2 flex-1">
                        <div className={`w-4 h-4 rounded border-2 ${color.bgClass} ${color.borderClass}`} />
                        <span className="text-sm text-slate-600">{color.label}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="border-t border-slate-200 mt-2 px-4 py-2 flex items-center justify-between">
            <button
              onClick={filterControls.clearAllFilters}
              disabled={!isFiltered}
              className="text-sm text-indigo-600 hover:text-indigo-700 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              Clear all
            </button>
            {isFiltered && (
              <span className="text-xs text-slate-600">
                Showing {filteredTaskCount} of {totalTaskCount}
              </span>
            )}
                  </div>
                </Menu.Items>
              </Portal>
            )}

            {/* Motion styles - per PolarTask design system */}
            <style>{`
              @keyframes menu-in {
                0% {
                  opacity: 0;
                  transform: translateY(-8px);
                }
                100% {
                  opacity: 1;
                  transform: translateY(0);
                }
              }
              .animate-menu-in {
                animation: menu-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
              }
            `}</style>
          </>
        )}
      </Menu>
    </div>
  )
}

/* ---------- AnimatedCheckbox Component ---------- */
type AnimatedCheckboxProps = {
  checked: boolean
  onChange: (checked: boolean) => void
}

function AnimatedCheckbox({ checked, onChange }: AnimatedCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-5 h-5 rounded-md border-2 flex items-center justify-center transition-[border-color,background-color,transform] focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-indigo-400 active:scale-95 ${
        checked
          ? "bg-indigo-600 border-indigo-600"
          : "bg-white border-slate-300 hover:border-indigo-400"
      }`}
      style={{
        transitionDuration: "var(--motion-d2)",
        transitionTimingFunction: "var(--ease-springy)"
      }}
    >
      <svg
        className={`w-3 h-3 text-white transition-[opacity,transform] ${
          checked ? "opacity-100 scale-100" : "opacity-0 scale-50"
        }`}
        style={{
          transitionDuration: "var(--motion-d2)",
          transitionTimingFunction: "var(--ease-springy)"
        }}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={3}
          d="M5 13l4 4L19 7"
        />
      </svg>
    </button>
  )
}

/* ---------- ToggleSwitch Component ---------- */
type ToggleSwitchProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
}

function ToggleSwitch({ checked, onChange, label }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 ${
        checked ? "bg-indigo-600" : "bg-slate-200"
      }`}
      style={{
        transitionDuration: "var(--motion-d2)",
        transitionTimingFunction: "var(--ease-standard)"
      }}
    >
      <span
        className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
        style={{
          transitionDuration: "var(--motion-d3)",
          transitionTimingFunction: "var(--ease-springy)"
        }}
      />
    </button>
  )
}
