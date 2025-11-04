// WorkspaceDropdown.tsx
import { Building2, ChevronDown, Pencil, Trash2, Plus } from "lucide-react"
import { useShadowRoot } from "~/context/ShadowRootContext"
import type { WorkspaceWithRole } from "~/hooks/useWorkspaces"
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

type WorkspaceDropdownProps = {
  workspaces: WorkspaceWithRole[]
  activeWorkspaceId: string | null
  onWorkspaceChange: (workspaceId: string) => void
  onAddWorkspace: () => void
  onEditWorkspace: (workspace: { id: string; name: string }) => void
  onDeleteWorkspace: (workspace: { id: string; name: string }) => void
}

export default function WorkspaceDropdown({
  workspaces,
  activeWorkspaceId,
  onWorkspaceChange,
  onAddWorkspace,
  onEditWorkspace,
  onDeleteWorkspace
}: WorkspaceDropdownProps) {
  const shadowRoot = useShadowRoot()

  // Find active workspace for button label
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)

  // Check if user only has 1 workspace (prevent deletion)
  const hasOnlyOneWorkspace = workspaces.length === 1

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
                  activeWorkspace ? "text-indigo-700 font-medium" : "text-slate-600"
                )}
              >
                <Building2 className="w-4 h-4 text-slate-400" />
                {activeWorkspace ? activeWorkspace.name : "Select workspace"}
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
            Select workspace
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent
        container={shadowRoot}
        align="start"
        sideOffset={8}
        className="w-64 rounded-2xl border border-slate-200 bg-white shadow-lg p-1 max-h-[400px] overflow-y-auto animate-menu-in"
      >
        {workspaces.map((workspace) => {
          const isActive = workspace.id === activeWorkspaceId
          const isAdminOrOwner = workspace.role === "owner" || workspace.role === "admin"

          return (
            <DropdownMenuItem
              key={workspace.id}
              asChild
              onSelect={(e) => e.preventDefault()}
            >
              <div
                className={cn(
                  "group relative px-3 py-2 flex items-center gap-2 rounded-md cursor-pointer",
                  "transition-colors duration-[var(--motion-d1)]",
                  "focus:outline-none",
                  isActive && "bg-indigo-50 text-indigo-700",
                  !isActive && "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                {/* Active indicator dot */}
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />
                )}

                {/* Workspace name - clickable to switch workspace */}
                <button
                  onClick={() => onWorkspaceChange(workspace.id)}
                  className="flex-1 text-left text-sm truncate focus:outline-none"
                >
                  {workspace.name}
                </button>

                {/* Edit & Delete icons - visible on hover */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-[var(--motion-d1)]">
                  {/* Only show edit to admins/owners */}
                  {isAdminOrOwner && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onEditWorkspace(workspace)
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-95 transition-all duration-[var(--motion-d1)]"
                      aria-label={`Edit ${workspace.name}`}
                      title="Edit workspace"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}

                  {/* Show delete to everyone, frontend handles disabling */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      if (!hasOnlyOneWorkspace) {
                        onDeleteWorkspace(workspace)
                      }
                    }}
                    disabled={hasOnlyOneWorkspace}
                    className={cn(
                      "p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-400",
                      "active:scale-95 transition-all duration-[var(--motion-d1)]",
                      hasOnlyOneWorkspace
                        ? "text-slate-300 cursor-not-allowed"
                        : "text-rose-400 hover:text-rose-600 hover:bg-rose-50"
                    )}
                    aria-label={`Delete ${workspace.name}`}
                    title={
                      hasOnlyOneWorkspace
                        ? "Cannot delete your only workspace"
                        : "Delete workspace"
                    }
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </DropdownMenuItem>
          )
        })}

        <DropdownMenuSeparator className="my-1" />

        {/* Create Workspace Button */}
        <DropdownMenuItem
          onClick={onAddWorkspace}
          className="px-3 py-2 text-sm flex items-center gap-2 cursor-pointer rounded-md text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 focus:bg-indigo-50 focus:text-indigo-700 transition-colors duration-[var(--motion-d1)]"
        >
          <Plus className="w-4 h-4" />
          Create workspace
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
