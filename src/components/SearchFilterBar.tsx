// src/components/SearchFilterBar.tsx
import { useState, useEffect, useRef } from "react"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import { useUser } from "~/hooks/useUser"
import { track } from "~/utils/analytics"

type SearchFilterBarProps = {
  filterControls: UseTaskFiltersReturn
  viewMode: "team" | "my-tasks"
  totalTaskCount: number
  filteredTaskCount: number
  availableTags: string[]
  onOpenFilters?: () => void
}

export default function SearchFilterBar({
  filterControls,
  viewMode,
  totalTaskCount,
  filteredTaskCount,
  availableTags,
  onOpenFilters
}: SearchFilterBarProps) {
  const { userDoc } = useUser()

  const [searchInput, setSearchInput] = useState(filterControls.filters.searchQuery)
  const debounceRef = useRef<NodeJS.Timeout>()
  const lastTrackedSearchRef = useRef<string>("")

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

      {/* Filter Dialog Button */}
      <button
        onClick={onOpenFilters}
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
      </button>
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
