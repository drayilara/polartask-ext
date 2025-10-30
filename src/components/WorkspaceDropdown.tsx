// WorkspaceDropdown.tsx
import { useState } from "react"
import { Menu } from "@headlessui/react"
import { ChevronDownIcon, PencilIcon, TrashIcon, BuildingOffice2Icon } from "@heroicons/react/24/outline"
import type { WorkspaceWithRole } from "~/hooks/useWorkspaces"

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
  // Find active workspace for button label
  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId)

  // Check if user only has 1 workspace (prevent deletion)
  const hasOnlyOneWorkspace = workspaces.length === 1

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
            Select workspace
            {/* Arrow pointer */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
              <div className="border-4 border-transparent border-t-slate-900" />
            </div>
          </div>
        )}

        <Menu.Button
          className={`inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-[transform,background-color] duration-[var(--motion-d1)] ${
            activeWorkspace ? "text-indigo-700 font-medium" : "text-slate-600"
          }`}
        >
        <BuildingOffice2Icon className="w-4 h-4 text-slate-400" />
        {activeWorkspace ? activeWorkspace.name : "Select workspace"}
        <ChevronDownIcon className="w-4 h-4" />
      </Menu.Button>
      </div>

      <Menu.Items className="absolute left-0 mt-2 w-64 origin-top-left rounded-2xl border border-slate-200 bg-white shadow-lg focus:outline-none z-[100] animate-menu-in max-h-[400px] overflow-y-auto">
        <div className="py-1">
          {/* Workspace Items */}
          {workspaces.map((workspace) => {
            const isActive = workspace.id === activeWorkspaceId
            const isAdminOrOwner = workspace.role === "owner" || workspace.role === "admin"

            return (
              <Menu.Item key={workspace.id}>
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

                    {/* Workspace name - clickable to switch workspace */}
                    <button
                      onClick={() => onWorkspaceChange(workspace.id)}
                      className="flex-1 text-left text-sm truncate"
                    >
                      {workspace.name}
                    </button>

                    {/* Edit & Delete icons - visible to all users */}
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
                          <PencilIcon className="w-4 h-4" />
                        </button>
                      )}

                      {/* Show delete to everyone, backend will handle permission check */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          if (!hasOnlyOneWorkspace) {
                            onDeleteWorkspace(workspace)
                          }
                        }}
                        disabled={hasOnlyOneWorkspace}
                        className={`p-1 rounded-md focus:outline-none focus:ring-2 focus:ring-rose-400 active:scale-95 transition-all duration-[var(--motion-d1)] ${
                          hasOnlyOneWorkspace
                            ? "text-slate-300 cursor-not-allowed"
                            : "text-rose-400 hover:text-rose-600 hover:bg-rose-50"
                        }`}
                        aria-label={`Delete ${workspace.name}`}
                        title={
                          hasOnlyOneWorkspace
                            ? "Cannot delete your only workspace"
                            : "Delete workspace"
                        }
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

          {/* Create Workspace Button */}
          <Menu.Item>
            {({ active }) => (
              <button
                onClick={onAddWorkspace}
                className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                  active ? "bg-indigo-50 text-indigo-700" : "text-slate-600"
                }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Create workspace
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
