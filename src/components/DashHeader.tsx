import { useState, useRef, useEffect } from "react"
import { Info, Settings, ChevronLeft, ChevronRight, Plus } from "lucide-react"
import SearchFilterBar from "./SearchFilterBar"
import LayoutSwitcher from "./LayoutSwitcher"
import FeedbackDropdown from "./FeedbackDropdown"
import UserProfileDropdown from "./UserProfileDropdown"
import ProjectDropdown from "./ProjectDropdown"
// WorkspaceDropdown removed - workspace management moved to Settings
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
  viewMode: "team" | "my-tasks" | "workspace"
  onViewModeChange: (mode: "team" | "my-tasks" | "workspace") => void
  layoutMode: "grid" | "list"
  onLayoutModeChange: (mode: "grid" | "list") => void
  myTasksLayoutMode?: "grid" | "list"
  onMyTasksLayoutModeChange?: (mode: "grid" | "list") => void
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
  onOpenTaskFromNotification: (taskId: string, projectId: string) => void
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
  layoutMode,
  onLayoutModeChange,
  myTasksLayoutMode,
  onMyTasksLayoutModeChange,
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
  onOpenTaskFromNotification
}: DashHeaderProps) {
  // Notification drawer state
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false)

  // Get workspace info for My Tasks view
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)

  // Get Shadow DOM reference for tooltips
  const shadowRoot = useShadowRoot()

  // Handle notification click - open task directly without context switching
  const handleNotificationClick = (notification: NotificationDoc) => {
    if (notification.taskId && notification.projectId) {
      // Open the task in a drawer without switching view or project
      onOpenTaskFromNotification(notification.taskId, notification.projectId)
    }
  }

  return (
    <>
    <header className="sticky top-0 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white border-b border-slate-200 overflow-visible">
      {/* Row 1: Title/Workspace + Action Bar + Invite */}
      <div className="relative z-20 px-6 py-3 flex items-center gap-3 overflow-x-auto">
        <div className="flex-shrink-0">
          {viewMode === "team" ? (
            /* Boards view: Show workspace logo and name */
            <div className="flex items-center gap-2.5">
              {workspace?.logoURL ? (
                <img
                  src={workspace.logoURL}
                  alt={workspace.name}
                  className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-base font-medium flex-shrink-0">
                  {(workspace?.name || "W").charAt(0).toUpperCase()}
                </div>
              )}
              <h1 className="text-base font-medium text-slate-800 whitespace-nowrap">
                {workspace?.name || "Workspace"}
              </h1>
            </div>
          ) : (
            /* My Tasks / Workspace view: Show workspace logo and name */
            <div className="flex items-center gap-2.5">
              {workspace?.logoURL ? (
                <img
                  src={workspace.logoURL}
                  alt={workspace.name}
                  className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center text-base font-medium flex-shrink-0">
                  {(workspace?.name || "W").charAt(0).toUpperCase()}
                </div>
              )}
              <h1 className="text-base font-medium text-slate-800 whitespace-nowrap">
                {workspace?.name || "Workspace"}
              </h1>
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

      {/* Row 2: Project Tab Bar + View Controls */}
      <div className="px-6 pb-3 flex items-center gap-4 overflow-visible">
        {/* Show project tab bar in Team/Boards view */}
        {viewMode === "team" && (
          <ProjectTabBar
            projects={projects}
            activeProjectId={activeProjectId}
            onProjectChange={onProjectChange}
            onAddProject={onAddProject}
            isAdmin={isAdmin}
          />
        )}
        {/* View Controls - grouped on the right */}
        <div className="ml-auto flex items-center gap-2">
          <ViewSwitcher
            value={viewMode}
            onChange={onViewModeChange}
            userDoc={userDoc}
            isAdminOrOwner={isAdmin}
          />
          {/* Layout Switcher - for team and my-tasks views */}
          {viewMode === "team" && (
            <LayoutSwitcher
              value={layoutMode}
              onChange={onLayoutModeChange}
            />
          )}
          {viewMode === "my-tasks" && myTasksLayoutMode && onMyTasksLayoutModeChange && (
            <LayoutSwitcher
              value={myTasksLayoutMode}
              onChange={onMyTasksLayoutModeChange}
            />
          )}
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
  value: "team" | "my-tasks" | "workspace"
  onChange: (mode: "team" | "my-tasks" | "workspace") => void
  userDoc: any
  isAdminOrOwner: boolean
}

function ViewSwitcher({ value, onChange, userDoc, isAdminOrOwner }: ViewSwitcherProps) {
  // For admins/owners: 3 tabs (my-tasks=0%, team=100%, workspace=200%)
  // For members: 2 tabs (my-tasks=0%, team=100%)
  const thumbX = value === "my-tasks"
    ? "translateX(0%)"
    : value === "team"
      ? "translateX(100%)"
      : "translateX(200%)"

  return (
    <div className="inline-flex items-center">
      <div
        className={`relative grid rounded-2xl border border-slate-200 bg-white p-1 shadow-sm ${
          isAdminOrOwner ? "grid-cols-3 w-[320px]" : "grid-cols-2 w-[220px]"
        }`}
        role="tablist"
        aria-label="View switcher"
      >
        {/* Animated thumb */}
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-y-1 left-1 rounded-xl bg-slate-100 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.35)] ${
            isAdminOrOwner ? "w-[calc(33.333%-0.25rem)]" : "w-[calc(50%-0.25rem)]"
          }`}
          style={{
            transform: thumbX,
            transitionProperty: "transform",
            transitionTimingFunction: "var(--ease-springy)",
            transitionDuration: "var(--motion-d3)"
          }}
        />
        {/* Tab 1: My Tasks */}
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
        {/* Tab 2: Boards */}
        <button
          role="tab"
          aria-selected={value === "team"}
          onClick={() => onChange("team")}
          className={`relative z-10 h-8 px-3 text-sm rounded-xl transition-colors whitespace-nowrap ${
            value === "team" ? "text-indigo-700" : "text-slate-600 hover:text-slate-800"
          }`}
        >
          Boards
        </button>
        {/* Tab 3: Workspace - Only visible to admins/owners */}
        {isAdminOrOwner && (
          <button
            role="tab"
            aria-selected={value === "workspace"}
            onClick={() => onChange("workspace")}
            className={`relative z-10 h-8 px-3 text-sm rounded-xl transition-colors whitespace-nowrap ${
              value === "workspace" ? "text-indigo-700" : "text-slate-600 hover:text-slate-800"
            }`}
          >
            Workspace
          </button>
        )}
      </div>
    </div>
  )
}

/* ---------- Project Tab Bar ---------- */
type ProjectTabBarProps = {
  projects: Array<{ id: string; name: string }>
  activeProjectId: string | null
  onProjectChange: (projectId: string) => void
  onAddProject: () => void
  isAdmin: boolean
}

function ProjectTabBar({
  projects,
  activeProjectId,
  onProjectChange,
  onAddProject,
  isAdmin
}: ProjectTabBarProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const pillRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const [thumbStyle, setThumbStyle] = useState({ left: 0, width: 0 })

  // Check scroll position to update arrow states
  const updateScrollState = () => {
    const container = scrollContainerRef.current
    if (!container) return

    setCanScrollLeft(container.scrollLeft > 0)
    setCanScrollRight(
      container.scrollLeft < container.scrollWidth - container.clientWidth - 1
    )
  }

  // Update scroll state on mount and when projects change
  useEffect(() => {
    updateScrollState()
    // Also update on resize
    window.addEventListener("resize", updateScrollState)
    return () => window.removeEventListener("resize", updateScrollState)
  }, [projects])

  // Scroll to active project on mount/change
  useEffect(() => {
    if (!activeProjectId || !scrollContainerRef.current) return

    const activeButton = scrollContainerRef.current.querySelector(
      `[data-project-id="${activeProjectId}"]`
    ) as HTMLElement

    if (activeButton) {
      activeButton.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center"
      })
    }
  }, [activeProjectId])

  const scrollBy = (direction: "left" | "right") => {
    const container = scrollContainerRef.current
    if (!container) return

    const scrollAmount = 200
    container.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth"
    })
  }

  return (
    <div className="flex items-center gap-1.5">
      {/* Left arrow */}
      <button
        onClick={() => scrollBy("left")}
        disabled={!canScrollLeft}
        className={`flex items-center justify-center w-7 h-7 rounded-lg border transition-all ${
          canScrollLeft
            ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-800 shadow-sm"
            : "border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed"
        }`}
        aria-label="Scroll left"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* Scrollable project pills */}
      <div
        ref={scrollContainerRef}
        onScroll={updateScrollState}
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide max-w-[500px]"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {projects.map((project) => (
          <button
            key={project.id}
            data-project-id={project.id}
            onClick={() => onProjectChange(project.id)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
              activeProjectId === project.id
                ? "bg-indigo-100 text-indigo-700 shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"
            }`}
          >
            {project.name}
          </button>
        ))}
      </div>

      {/* Right arrow */}
      <button
        onClick={() => scrollBy("right")}
        disabled={!canScrollRight}
        className={`flex items-center justify-center w-7 h-7 rounded-lg border transition-all ${
          canScrollRight
            ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-800 shadow-sm"
            : "border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed"
        }`}
        aria-label="Scroll right"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Add project button (admin only) - outside to the right */}
      {isAdmin && (
        <button
          onClick={onAddProject}
          className="flex items-center justify-center w-7 h-7 rounded-lg border border-slate-200 bg-white text-slate-400 hover:bg-slate-50 hover:text-slate-600 shadow-sm transition-all"
          aria-label="Add board"
        >
          <Plus className="w-4 h-4" />
        </button>
      )}
    </div>
  )
}
