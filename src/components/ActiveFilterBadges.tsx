// src/components/ActiveFilterBadges.tsx
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { QuickFilterPreset } from "~/types/filters"
import type { StatusDefinition } from "~/utils/db"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjects } from "~/hooks/useProjects"
import { getTagColor } from "~/utils/tagColors"

// Helper function to format dates as DD/MM/YYYY
function formatDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

type ActiveFilterBadgesProps = {
  filterControls: UseTaskFiltersReturn
  statuses?: StatusDefinition[]
  onSaveFilter?: () => void
  activeFilterId?: string | null
}

const quickFilterLabels: Record<QuickFilterPreset, string> = {
  my_tasks: "My Tasks",
  unassigned: "Unassigned",
  due_this_week: "Due This Week",
  overdue: "Past Due",
  high_priority: "Urgent"
}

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

export default function ActiveFilterBadges({ filterControls, statuses = [], onSaveFilter, activeFilterId }: ActiveFilterBadgesProps) {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)
  const { filters } = filterControls

  const hasActiveFilters = filterControls.activeFilterCount > 0

  if (!hasActiveFilters) return null

  return (
    <div className="px-6 pt-2">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-slate-200 bg-white px-2 py-2 shadow-sm animate-[filter-bar-in_180ms_cubic-bezier(0.2,0.8,0.2,1)_both]">
        {/* Search Query Chip */}
        {filters.searchQuery && (
          <Chip onRemove={filterControls.clearSearch} icon={<Magnifier size={14} />}>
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

        {/* Hierarchical Project-Status Filter Chips (My Tasks view only) */}
        {/* Each project-status combination gets its own removable chip */}
        {filters.filterMode === "hierarchical" && filters.hierarchicalFilters.length > 0 && (
          <>
            {filters.hierarchicalFilters.flatMap((combo) => {
              const project = projects.find((p) => p.id === combo.projectId)
              const projectName = project?.name || "Unknown"

              // If all statuses selected, show one "All" chip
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

              // Otherwise, create individual chip for each status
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

        {/* Tag Filter Chips - Individual colored badges */}
        {filters.tagFilter.map((tagName) => {
          const color = getTagColor(tagName)
          return (
            <span
              key={tagName}
              className="inline-flex items-center gap-1 rounded-full text-[11px] px-2 py-1 border whitespace-nowrap animate-[chip-in_120ms_cubic-bezier(0.34,1.56,0.64,1)_both]"
              style={{
                backgroundColor: color.bgHex,
                color: color.textHex,
                borderColor: color.borderHex
              }}
            >
              <span
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ backgroundColor: color.hex }}
              />
              {tagName}
              <button
                onClick={() => filterControls.toggleTag(tagName)}
                className="ml-0.5 grid place-items-center rounded-md p-0.5 hover:bg-white/60 active:scale-95 transition-transform duration-[120ms]"
                style={{ color: color.textHex }}
                aria-label="Remove"
              >
                ×
              </button>
            </span>
          )
        })}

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

        {filters.hasComments !== null && (
          <Chip onRemove={() => filterControls.setHasComments(null)}>
            Has Comments
          </Chip>
        )}

        {/* Action Buttons */}
        <div className="ml-auto flex items-center gap-3">
          {/* Save Filter Button - only show when not matching a saved filter */}
          {onSaveFilter && !activeFilterId && (
            <button
              onClick={onSaveFilter}
              className="rounded-2xl bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform whitespace-nowrap"
            >
              Save Filter
            </button>
          )}

          {/* Clear All Button */}
          <button
            onClick={filterControls.clearAllFilters}
            className="text-xs text-slate-600 hover:text-slate-900 underline underline-offset-2 transition-colors duration-[120ms] active:scale-95"
          >
            Clear all
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------- Chip Component ---------- */
type ChipProps = {
  children: React.ReactNode
  onRemove: () => void
  icon?: React.ReactNode
}

function Chip({ children, onRemove, icon }: ChipProps) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 ring-1 ring-slate-200 text-[12px] text-slate-700 px-2 py-1 whitespace-nowrap animate-[chip-in_120ms_cubic-bezier(0.34,1.56,0.64,1)_both]">
      {icon}
      {children}
      <button
        onClick={onRemove}
        className="ml-1 grid place-items-center rounded-md p-0.5 text-slate-500 hover:bg-white/60 active:scale-95 transition-transform duration-[120ms]"
        aria-label="Remove"
      >
        ×
      </button>
    </span>
  )
}

/* ---------- Magnifier Icon ---------- */
function Magnifier({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="text-slate-500"
    >
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
      <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
