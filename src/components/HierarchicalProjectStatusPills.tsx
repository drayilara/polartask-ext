import { useState } from "react"
import { ChevronRight, ChevronDown } from "lucide-react"
import { cn } from "~/utils/cn"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { ProjectDoc, StatusDefinition } from "~/utils/db"
import { DEFAULT_STATUSES } from "~/utils/db"

type HierarchicalProjectStatusPillsProps = {
  filterControls: UseTaskFiltersReturn
  projects: ProjectDoc[]
}

export default function HierarchicalProjectStatusPills({
  filterControls,
  projects,
}: HierarchicalProjectStatusPillsProps) {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set())

  const toggleProjectExpansion = (projectId: string) => {
    const newExpanded = new Set(expandedProjects)
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId)
    } else {
      newExpanded.add(projectId)
    }
    setExpandedProjects(newExpanded)
  }

  const getProjectSelectionState = (projectId: string, statuses: StatusDefinition[]) => {
    const selectedCount = statuses.filter((status) =>
      filterControls.isProjectStatusSelected(projectId, status.id)
    ).length

    if (selectedCount === 0) return { state: "none", badge: null }
    if (selectedCount === statuses.length) return { state: "all", badge: "All" }
    return { state: "partial", badge: selectedCount.toString() }
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-900 mb-3">
        Projects & Status
      </h3>
      <div className="space-y-2">
        {projects.map((project) => {
          const isExpanded = expandedProjects.has(project.id)
          const statuses = project.statuses ?? DEFAULT_STATUSES
          const { state, badge } = getProjectSelectionState(project.id, statuses)

          return (
            <div
              key={project.id}
              className={cn(
                "rounded-2xl border transition-all overflow-hidden",
                state === "none" && "bg-white border-slate-200 hover:border-slate-300",
                state === "partial" && "bg-indigo-50 border-indigo-200",
                state === "all" && "bg-indigo-600 border-indigo-600"
              )}
            >
              {/* Project Header */}
              <button
                onClick={() => toggleProjectExpansion(project.id)}
                className={cn(
                  "w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all cursor-pointer",
                  state === "none" && "text-slate-700",
                  state === "partial" && "text-indigo-900",
                  state === "all" && "text-white"
                )}
              >
                {/* Chevron */}
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 flex-shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 flex-shrink-0" />
                )}

                {/* Project Name */}
                <span className="flex-1 text-left">{project.name}</span>

                {/* Selection Badge */}
                {badge && (
                  <span
                    className={cn(
                      "px-2 py-0.5 text-xs rounded-full font-medium",
                      state === "all" && "bg-white/20 text-white",
                      state === "partial" && "bg-indigo-100 text-indigo-700"
                    )}
                  >
                    {badge}
                  </span>
                )}
              </button>

              {/* Status Pills - shown when expanded, inside nested container */}
              {isExpanded && (
                <div className="px-4 pb-3 pt-1 animate-[slide-in_180ms_cubic-bezier(0.2,0.8,0.2,1)_both]">
                  <div className="rounded-xl border border-slate-200 bg-white/50 p-3 flex flex-wrap gap-2">
                    {statuses.map((status) => {
                      const isSelected = filterControls.isProjectStatusSelected(
                        project.id,
                        status.id
                      )

                      return (
                        <button
                          key={status.id}
                          onClick={(e) => {
                            e.stopPropagation()
                            filterControls.toggleProjectStatusCombo(project.id, status.id)
                          }}
                          className={cn(
                            "px-3 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer",
                            isSelected
                              ? "bg-indigo-600 text-white shadow-sm"
                              : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300"
                          )}
                        >
                          {status.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Add slide-in animation keyframes */}
      <style>{`
        @keyframes slide-in {
          from {
            opacity: 0;
            transform: translateY(-4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  )
}
