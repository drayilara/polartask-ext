// ProjectDropdown.tsx
import { useState } from "react"
import { Menu } from "@headlessui/react"
import { ChevronDownIcon, PencilIcon, TrashIcon, FolderIcon } from "@heroicons/react/24/outline"

type ProjectDropdownProps = {
  projects: Array<{ id: string; name: string }>
  activeProjectId: string | null
  onProjectChange: (projectId: string) => void
  onAddProject: () => void
  onEditProject: (project: { id: string; name: string }) => void
  onDeleteProject: (project: { id: string; name: string }) => void
}

export default function ProjectDropdown({
  projects,
  activeProjectId,
  onProjectChange,
  onAddProject,
  onEditProject,
  onDeleteProject
}: ProjectDropdownProps) {
  // Find active project for button label
  const activeProject = projects.find((p) => p.id === activeProjectId)

  // Tooltip state
  const [showTooltip, setShowTooltip] = useState(false)

  return (
    <Menu as="div" className="relative inline-block text-left">
      <div
        className="relative"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        {/* Custom tooltip */}
        {showTooltip && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-slate-900 text-white text-xs rounded-lg shadow-lg whitespace-nowrap animate-[fade-in_150ms_ease-out] z-[200]">
            Select project
            {/* Arrow pointer */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
              <div className="border-4 border-transparent border-t-slate-900" />
            </div>
          </div>
        )}

        <Menu.Button
          className={`inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-[transform,background-color] duration-[var(--motion-d1)] ${
            activeProject ? "text-indigo-700 font-medium" : "text-slate-600"
          }`}
        >
        <FolderIcon className="w-4 h-4 text-slate-400" />
        {activeProject ? activeProject.name : "Select project"}
        <ChevronDownIcon className="w-4 h-4" />
      </Menu.Button>
      </div>

      <Menu.Items className="absolute left-0 mt-2 w-64 origin-top-left rounded-2xl border border-slate-200 bg-white shadow-lg focus:outline-none z-[100] animate-menu-in max-h-[400px] overflow-y-auto">
        <div className="py-1">
          {/* Project Items */}
          {projects.map((project) => {
            const isActive = project.id === activeProjectId

            return (
              <Menu.Item key={project.id}>
                {({ active }) => (
                  <div
                    className={`group relative px-3 py-2 flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700"
                        : active
                        ? "bg-slate-50 text-slate-900"
                        : "text-slate-600"
                    }`}
                  >
                    {/* Active indicator dot */}
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />
                    )}

                    {/* Project name - clickable to switch project */}
                    <button
                      onClick={() => onProjectChange(project.id)}
                      className="flex-1 text-left text-sm truncate"
                    >
                      {project.name}
                    </button>

                    {/* Edit & Delete icons - appear on hover */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-[var(--motion-d1)]">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onEditProject(project)
                        }}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-95 transition-all duration-[var(--motion-d1)]"
                        aria-label={`Edit ${project.name}`}
                        title="Edit project"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteProject(project)
                        }}
                        className="p-1 rounded-md text-rose-400 hover:text-rose-600 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-400 active:scale-95 transition-all duration-[var(--motion-d1)]"
                        aria-label={`Delete ${project.name}`}
                        title="Delete project"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </Menu.Item>
            )
          })}

          {/* Separator */}
          <div className="border-t border-slate-200 my-1" />

          {/* Create Project Button */}
          <Menu.Item>
            {({ active }) => (
              <button
                onClick={onAddProject}
                className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                  active ? "bg-indigo-50 text-indigo-700" : "text-slate-600"
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Create project
              </button>
            )}
          </Menu.Item>
        </div>
      </Menu.Items>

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
    </Menu>
  )
}
