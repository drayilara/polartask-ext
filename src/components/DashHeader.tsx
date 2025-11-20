import { useState } from "react"
import { Info, Settings } from "lucide-react"
import SearchFilterBar from "./SearchFilterBar"
import FeedbackDropdown from "./FeedbackDropdown"
import UserProfileDropdown from "./UserProfileDropdown"
import ProjectDropdown from "./ProjectDropdown"
import WorkspaceDropdown from "./WorkspaceDropdown"
import { NotificationIcon } from "./NotificationIcon"
import { NotificationDrawer } from "./NotificationDrawer"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import type { WorkspaceWithRole } from "~/hooks/useWorkspaces"
import type { StatusDefinition } from "~/utils/db"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useShadowRoot } from "~/context/ShadowRootContext"
import type { NotificationDoc } from "~/types/notifications"

type DashHeaderProps = {
  onInviteMemberClick: () => void
  onSettingsClick: () => void
  onGetHelpClick: () => void
  onGiveFeedbackClick: () => void
  onLogOut: () => void
  onOpenFilters?: () => void
  viewMode: "team" | "my-tasks"
  onViewModeChange: (mode: "team" | "my-tasks") => void
  filterControls: UseTaskFiltersReturn
  totalTaskCount: number
  filteredTaskCount: number
  availableTags: string[]
  statuses: StatusDefinition[]
  activeWorkspaceId: string | null
  onWorkspaceChange: (workspaceId: string) => void
  onAddWorkspace: () => void
  onEditWorkspace: (workspace: { id: string; name: string }) => void
  onDeleteWorkspace: (workspace: { id: string; name: string }) => void
  workspaces: WorkspaceWithRole[]
  activeProjectId: string | null
  onProjectChange: (projectId: string) => void
  onAddProject: () => void
  onEditProject: (project: { id: string; name: string }) => void
  onDeleteProject: (project: { id: string; name: string }) => void
  projects: Array<{ id: string; name: string }>
  userDoc: any
  isAdmin: boolean
  onHighlightTask: (taskId: string) => void
}

export default function DashHeader({
  onInviteMemberClick,
  onSettingsClick,
  onGetHelpClick,
  onGiveFeedbackClick,
  onLogOut,
  onOpenFilters,
  viewMode,
  onViewModeChange,
  filterControls,
  totalTaskCount,
  filteredTaskCount,
  availableTags,
  statuses,
  activeWorkspaceId,
  onWorkspaceChange,
  onAddWorkspace,
  onEditWorkspace,
  onDeleteWorkspace,
  workspaces,
  activeProjectId,
  onProjectChange,
  onAddProject,
  onEditProject,
  onDeleteProject,
  projects,
  userDoc,
  isAdmin,
  onHighlightTask
}: DashHeaderProps) {
  // Notification drawer state
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false)

  // Get workspace info for My Tasks view
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)

  // Get Shadow DOM reference for tooltips
  const shadowRoot = useShadowRoot()

  // Handle notification click - navigate to task
  const handleNotificationClick = (notification: NotificationDoc) => {
    if (notification.taskId && notification.projectId) {
      // Switch to team view and set the project
      onViewModeChange("team")
      onProjectChange(notification.projectId)

      // Highlight the task
      onHighlightTask(notification.taskId)
    }
  }

  return (
    <>
    <header className="sticky top-0 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white border-b border-slate-200 overflow-visible">
      {/* Row 1: Title + Action Bar + Invite */}
      <div className="relative z-20 px-6 py-3 flex items-center gap-3 overflow-x-auto">
        <div className="flex-shrink-0">
          <h1 className="text-lg font-semibold text-slate-900 whitespace-nowrap">Dashboard</h1>
          {viewMode === "my-tasks" && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 flex-shrink-0" />
              <span className="text-xs font-medium text-slate-600">{workspace?.name || "Workspace"}</span>
            </div>
          )}
        </div>

        {/* Action Bar - search, filters, notifications, feedback, settings */}
        <div className="ml-auto flex items-center gap-2 flex-shrink-0">
          <SearchFilterBar
            filterControls={filterControls}
            viewMode={viewMode}
            totalTaskCount={totalTaskCount}
            filteredTaskCount={filteredTaskCount}
            availableTags={availableTags}
            onOpenFilters={onOpenFilters}
          />
          <NotificationIcon onClick={() => setNotificationDrawerOpen(true)} />
          <FeedbackDropdown
            onGetHelpClick={onGetHelpClick}
            onGiveFeedbackClick={onGiveFeedbackClick}
          />

          {/* Settings Button */}
          <button
            onClick={onSettingsClick}
            className="flex items-center justify-center w-9 h-9 rounded-xl text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-95 transition-all flex-shrink-0"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5" />
          </button>

          {isAdmin && (
            <button
              onClick={onInviteMemberClick}
              className="rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform flex-shrink-0 whitespace-nowrap"
            >
              Invite Member
            </button>
          )}
          <UserProfileDropdown
            userDoc={userDoc}
            onLogOut={onLogOut}
          />
        </div>
      </div>

      {/* Row 2: Workspace + Projects + View Switcher */}
      <div className="px-6 pb-3 flex items-end gap-4 overflow-visible">
        {/* Only show workspace and project dropdowns in Team view */}
        {viewMode === "team" && (
          <>
            {/* Workspace Label + Dropdown Column */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-medium text-slate-600">
                  Workspace
                </label>
                <TooltipProvider>
                  <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="p-0.5 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                        aria-label="Workspace info"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      sideOffset={6}
                      container={shadowRoot}
                      className="bg-slate-900 text-white text-xs rounded-lg shadow-lg border-0 max-w-[200px]"
                    >
                      Workspaces organize your team and projects
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <WorkspaceDropdown
                workspaces={workspaces}
                activeWorkspaceId={activeWorkspaceId}
                onWorkspaceChange={onWorkspaceChange}
                onAddWorkspace={onAddWorkspace}
                onEditWorkspace={onEditWorkspace}
                onDeleteWorkspace={onDeleteWorkspace}
              />
            </div>

            {/* Slash separator */}
            <span className="text-slate-400 text-base mb-1.5 flex-shrink-0">
              /
            </span>

            {/* Project Label + Dropdown Column */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-medium text-slate-600">
                  Project
                </label>
                <TooltipProvider>
                  <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="p-0.5 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                        aria-label="Project info"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      sideOffset={6}
                      container={shadowRoot}
                      className="bg-slate-900 text-white text-xs rounded-lg shadow-lg border-0 max-w-[200px]"
                    >
                      Projects group related tasks within a workspace
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <ProjectDropdown
                projects={projects}
                activeProjectId={activeProjectId}
                onProjectChange={onProjectChange}
                onAddProject={onAddProject}
                onEditProject={onEditProject}
                onDeleteProject={onDeleteProject}
                isAdmin={isAdmin}
              />
            </div>
          </>
        )}
        <div className="ml-auto">
          <ViewSwitcher
            value={viewMode}
            onChange={onViewModeChange}
            userDoc={userDoc}
          />
        </div>
      </div>
    </header>

    {/* Notification Drawer */}
    <NotificationDrawer
      isOpen={notificationDrawerOpen}
      onClose={() => setNotificationDrawerOpen(false)}
      onNotificationClick={handleNotificationClick}
    />
    </>
  )
}

/* ---------- View Switcher ---------- */
type ViewSwitcherProps = {
  value: "team" | "my-tasks"
  onChange: (mode: "team" | "my-tasks") => void
  userDoc: any
}

function ViewSwitcher({ value, onChange, userDoc }: ViewSwitcherProps) {
  const thumbX = value === "team" ? "translateX(0%)" : "translateX(100%)"

  return (
    <div className="inline-flex items-center">
      <div
        className="relative grid grid-cols-2 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm w-[230px]"
        role="tablist"
        aria-label="View switcher"
      >
        {/* Animated thumb */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-slate-100 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.35)]"
          style={{
            transform: thumbX,
            transitionProperty: "transform",
            transitionTimingFunction: "var(--ease-springy)",
            transitionDuration: "var(--motion-d3)"
          }}
        />
        <button
          role="tab"
          aria-selected={value === "team"}
          onClick={() => onChange("team")}
          className={`relative z-10 h-8 px-3 text-sm rounded-xl transition-colors whitespace-nowrap ${
            value === "team" ? "text-indigo-700" : "text-slate-600 hover:text-slate-800"
          }`}
        >
          Team
        </button>
        <button
          role="tab"
          aria-selected={value === "my-tasks"}
          onClick={() => onChange("my-tasks")}
          className={`relative z-10 h-8 px-2 text-sm rounded-xl transition-colors whitespace-nowrap flex items-center gap-1 justify-center ${
            value === "my-tasks" ? "text-indigo-700" : "text-slate-600 hover:text-slate-800"
          }`}
        >
          {(userDoc?.customPhotoURL || userDoc?.photoURL) ? (
            <img
              src={userDoc?.customPhotoURL || userDoc?.photoURL}
              alt="You"
              className="w-[18px] h-[18px] rounded-full"
            />
          ) : (
            <div className="w-[18px] h-[18px] rounded-full bg-slate-100 text-[11px] text-slate-700 grid place-items-center ring-2 ring-slate-200">
              {(userDoc?.displayName || userDoc?.email || "U").charAt(0).toUpperCase()}
            </div>
          )}
          <span className="whitespace-nowrap">My Tasks</span>
        </button>
      </div>
    </div>
  )
}
