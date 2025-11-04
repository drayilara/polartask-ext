// ProjectDropdown.tsx
import { Folder, ChevronDown, Pencil, Trash2, Plus } from "lucide-react"
import { useShadowRoot } from "~/context/ShadowRootContext"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import { cn } from "~/utils/cn"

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
  const shadowRoot = useShadowRoot()

  // Find active project for button label
  const activeProject = projects.find((p) => p.id === activeProjectId)

  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                className={cn(
                  "inline-flex items-center gap-2 rounded-2xl border border-slate-200",
                  "bg-white px-3 py-1.5 text-sm shadow-sm",
                  "hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400",
                  "active:scale-[0.98] transition-[transform,background-color]",
                  "duration-[var(--motion-d1)]",
                  "data-[state=open]:bg-slate-50",
                  activeProject ? "text-indigo-700 font-medium" : "text-slate-600"
                )}
              >
                <Folder className="w-4 h-4 text-slate-400" />
                {activeProject ? activeProject.name : "Select project"}
                <ChevronDown className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            sideOffset={8}
            container={shadowRoot}
            className="bg-slate-900 text-white text-xs rounded-lg shadow-lg border-0"
          >
            Select project
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent
        container={shadowRoot}
        align="start"
        sideOffset={8}
        className="w-64 rounded-2xl border border-slate-200 bg-white shadow-lg p-1 max-h-[400px] overflow-y-auto animate-menu-in"
      >
        {projects.map((project) => {
          const isActive = project.id === activeProjectId

          return (
            <DropdownMenuItem
              key={project.id}
              asChild
              onSelect={(e) => e.preventDefault()}
            >
              <div
                className={cn(
                  "group relative px-3 py-2 flex items-center gap-2 rounded-md cursor-pointer",
                  "transition-colors duration-[var(--motion-d1)]",
                  "outline-none",
                  isActive && "bg-indigo-50 text-indigo-700",
                  !isActive && "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                {/* Active indicator dot */}
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />
                )}

                {/* Project name - clickable to switch project */}
                <button
                  onClick={() => onProjectChange(project.id)}
                  className="flex-1 text-left text-sm truncate focus:outline-none"
                >
                  {project.name}
                </button>

                {/* Edit & Delete icons - visible on hover */}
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
                    <Pencil className="w-4 h-4" />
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
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </DropdownMenuItem>
          )
        })}

        <DropdownMenuSeparator className="my-1" />

        {/* Create Project Button */}
        <DropdownMenuItem
          onClick={onAddProject}
          className="px-3 py-2 text-sm flex items-center gap-2 cursor-pointer rounded-md text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 focus:bg-indigo-50 focus:text-indigo-700 transition-colors duration-[var(--motion-d1)]"
        >
          <Plus className="w-4 h-4" />
          Create project
        </DropdownMenuItem>
      </DropdownMenuContent>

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
    </DropdownMenu>
  )
}
