// src/components/HierarchicalProjectStatusFilter.tsx
import { useState } from "react"
import { ChevronRight } from "lucide-react"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { ProjectDoc, StatusDefinition } from "~/utils/db"

type HierarchicalProjectStatusFilterProps = {
  filterControls: UseTaskFiltersReturn
  projects: ProjectDoc[]
  getProjectStatuses: (projectId: string) => StatusDefinition[]
}

export default function HierarchicalProjectStatusFilter({
  filterControls,
  projects,
  getProjectStatuses
}: HierarchicalProjectStatusFilterProps) {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set())

  const toggleProjectExpansion = (projectId: string) => {
    setExpandedProjects((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(projectId)) {
        newSet.delete(projectId)
      } else {
        newSet.add(projectId)
      }
      return newSet
    })
  }

  return (
    <div className="space-y-1">
      <div className="px-3 py-2 text-xs font-medium text-slate-600">
        Projects & Statuses
      </div>
      <div className="max-h-[300px] overflow-y-auto">
        {projects.map((project) => {
          const statuses = getProjectStatuses(project.id)
          const isExpanded = expandedProjects.has(project.id)
          const isProjectSelected = filterControls.isProjectSelected(project.id)

          // Check if all statuses are selected
          const selectedStatusCount = statuses.filter((status) =>
            filterControls.isProjectStatusSelected(project.id, status.id)
          ).length
          const allStatusesSelected = isProjectSelected && selectedStatusCount === statuses.length
          const someStatusesSelected = isProjectSelected && selectedStatusCount > 0 && selectedStatusCount < statuses.length

          return (
            <div key={project.id} className="border-b border-slate-100 last:border-0">
              {/* Project row with expand button and checkbox */}
              <div className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                {/* Expand/collapse button */}
                <button
                  onClick={() => toggleProjectExpansion(project.id)}
                  className="p-0.5 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                  aria-label={isExpanded ? "Collapse" : "Expand"}
                >
                  <ChevronRight
                    className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                  />
                </button>

                {/* Parent checkbox with indeterminate state */}
                <div className="relative flex items-center">
                  <input
                    type="checkbox"
                    checked={allStatusesSelected}
                    ref={(el) => {
                      if (el) {
                        el.indeterminate = someStatusesSelected
                      }
                    }}
                    onChange={() => filterControls.toggleAllProjectStatuses(project.id, statuses.map(s => s.id))}
                    className="w-4 h-4 text-indigo-600 border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer"
                  />
                </div>

                {/* Project name */}
                <label
                  onClick={() => filterControls.toggleAllProjectStatuses(project.id, statuses.map(s => s.id))}
                  className="flex-1 text-sm font-medium text-slate-700 cursor-pointer select-none"
                >
                  {project.name}
                </label>

                {/* Status count badge */}
                {isProjectSelected && selectedStatusCount > 0 && (
                  <span className="text-xs text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                    {selectedStatusCount === statuses.length ? "All" : selectedStatusCount}
                  </span>
                )}
              </div>

              {/* Nested status checkboxes - animated expand/collapse */}
              {isExpanded && (
                <div className="pl-10 pr-3 pb-2 space-y-1 animate-in slide-in-from-top-2 duration-[180ms]">
                  {statuses
                    .sort((a, b) => a.order - b.order)
                    .map((status) => {
                      const isSelected = filterControls.isProjectStatusSelected(project.id, status.id)

                      return (
                        <label
                          key={status.id}
                          className="flex items-center gap-2 py-1 cursor-pointer group hover:bg-slate-50 rounded px-2"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => filterControls.toggleProjectStatusCombo(project.id, status.id)}
                            className="w-3.5 h-3.5 text-indigo-600 border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0 cursor-pointer"
                          />
                          <span className="text-sm text-slate-600 group-hover:text-slate-800 select-none">
                            {status.label}
                          </span>
                        </label>
                      )
                    })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Empty state */}
      {projects.length === 0 && (
        <div className="px-3 py-4 text-sm text-slate-500 text-center">
          No projects available
        </div>
      )}
    </div>
  )
}
