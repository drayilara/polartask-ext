import { useEffect, useRef, useState } from "react"
import SearchFilterBar from "./SearchFilterBar"
import FeedbackDropdown from "./FeedbackDropdown"
import type { UseTaskFiltersReturn } from "~/hooks/useTaskFilters"
import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline"

type DashHeaderProps = {
  onInviteMemberClick: () => void
  onSettingsClick: () => void
  onGetHelpClick: () => void
  onGiveFeedbackClick: () => void
  viewMode: "team" | "my-tasks"
  onViewModeChange: (mode: "team" | "my-tasks") => void
  filterControls: UseTaskFiltersReturn
  totalTaskCount: number
  filteredTaskCount: number
  availableTags: string[]
  activeProjectId: string | null
  onProjectChange: (projectId: string) => void
  onAddProject: () => void
  onEditProject: (project: { id: string; name: string }) => void
  onDeleteProject: (project: { id: string; name: string }) => void
  projects: Array<{ id: string; name: string }>
  userDoc: any
}

export default function DashHeader({
  onInviteMemberClick,
  onSettingsClick,
  onGetHelpClick,
  onGiveFeedbackClick,
  viewMode,
  onViewModeChange,
  filterControls,
  totalTaskCount,
  filteredTaskCount,
  availableTags,
  activeProjectId,
  onProjectChange,
  onAddProject,
  onEditProject,
  onDeleteProject,
  projects,
  userDoc
}: DashHeaderProps) {

  return (
    <header className="sticky top-0 z-40 backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white border-b border-slate-200">
      {/* Row 1: Title + Action Bar + Invite */}
      <div className="px-6 py-3 flex items-center gap-3 overflow-x-auto">
        <h1 className="text-lg font-semibold text-slate-900 flex-shrink-0 whitespace-nowrap">Dashboard</h1>

        {/* Action Bar - search, filters, feedback, settings */}
        <div className="ml-auto flex items-center gap-2 flex-shrink-0">
          <SearchFilterBar
            filterControls={filterControls}
            viewMode={viewMode}
            totalTaskCount={totalTaskCount}
            filteredTaskCount={filteredTaskCount}
            availableTags={availableTags}
          />
          <FeedbackDropdown
            onGetHelpClick={onGetHelpClick}
            onGiveFeedbackClick={onGiveFeedbackClick}
          />
          <button
            onClick={onSettingsClick}
            className="grid place-items-center rounded-2xl border border-slate-200 bg-white h-[34px] w-[34px] text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform"
            aria-label="Settings"
            title="Settings"
          >
            <WrenchScrewdriverIcon className="w-[18px] h-[18px]" />
          </button>
          <button
            onClick={onInviteMemberClick}
            className="rounded-2xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform flex-shrink-0 whitespace-nowrap"
          >
            Invite Member
          </button>
        </div>
      </div>

      {/* Row 2: Projects + View Switcher */}
      <div className="px-6 pb-3 flex items-center gap-3 overflow-x-auto">
        {/* Only show project strip in Team view */}
        {viewMode === "team" && (
          <ProjectStrip
            projects={projects}
            activeProjectId={activeProjectId}
            onProjectChange={onProjectChange}
            onAddProject={onAddProject}
            onEditProject={onEditProject}
            onDeleteProject={onDeleteProject}
          />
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
  )
}

/* ---------- Project Strip ---------- */
type ProjectStripProps = {
  projects: Array<{ id: string; name: string }>
  activeProjectId: string | null
  onProjectChange: (projectId: string) => void
  onAddProject: () => void
  onEditProject: (project: { id: string; name: string }) => void
  onDeleteProject: (project: { id: string; name: string }) => void
}

function ProjectStrip({ projects, activeProjectId, onProjectChange, onAddProject, onEditProject, onDeleteProject }: ProjectStripProps) {
  const widthStyle = { width: "calc(128px * 3 + 8px * 2 + 40px)" }

  return (
    <div className="relative flex items-center gap-2">
      <div className="relative" style={widthStyle}>
        <div className="flex items-center gap-2 overflow-x-auto overflow-y-visible no-scrollbar pr-10">
          {projects.map((project) => (
            <ProjectChip
              key={project.id}
              project={project}
              isActive={activeProjectId === project.id}
              onProjectChange={onProjectChange}
              onEditProject={onEditProject}
              onDeleteProject={onDeleteProject}
            />
          ))}
          <button
            onClick={onAddProject}
            className="h-8 px-3 grid place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-transform"
            title="Add Project"
          >
            <span className="text-lg leading-none">+</span>
          </button>
        </div>
        <div className="pointer-events-none absolute right-0 top-0 h-full w-8 bg-gradient-to-l from-white to-transparent" />
      </div>
    </div>
  )
}

/* ---------- Project Chip with Menu ---------- */
type ProjectChipProps = {
  project: { id: string; name: string }
  isActive: boolean
  onProjectChange: (projectId: string) => void
  onEditProject: (project: { id: string; name: string }) => void
  onDeleteProject: (project: { id: string; name: string }) => void
}

function ProjectChip({ project, isActive, onProjectChange, onEditProject, onDeleteProject }: ProjectChipProps) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState<number>(-1)
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const menuItems = [
    { id: "edit", label: "Edit project" },
    { id: "delete", label: "Delete project", danger: true }
  ]

  const close = () => {
    setOpen(false)
    setActiveIndex(-1)
    btnRef.current?.focus()
  }

  // Close on outside click
  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) {
        close()
      }
    }
    document.addEventListener("mousedown", onClick)
    return () => document.removeEventListener("mousedown", onClick)
  }, [open])

  // Keyboard navigation
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        close()
        return
      }
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setActiveIndex((i) => (i + 1) % menuItems.length)
      }
      if (e.key === "ArrowUp") {
        e.preventDefault()
        setActiveIndex((i) => (i - 1 + menuItems.length) % menuItems.length)
      }
      if (e.key === "Enter") {
        e.preventDefault()
        const item = menuItems[Math.max(0, activeIndex)]
        if (item) {
          handleAction(item.id)
        }
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, activeIndex])

  const handleAction = (id: string) => {
    if (id === "edit") {
      onEditProject(project)
    } else if (id === "delete") {
      onDeleteProject(project)
    }
    close()
  }

  const menuId = `project-menu-${project.id}`

  return (
    <div className="relative group">
      <button
        onClick={() => onProjectChange(project.id)}
        className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 pr-8 text-sm shadow-sm transition-colors whitespace-nowrap ${
          isActive
            ? "bg-indigo-50 text-indigo-700 border-indigo-200"
            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
        }`}
      >
        {isActive && (
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
        )}
        {project.name}
      </button>

      {/* Ellipsis Menu Button */}
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={(e) => {
          e.stopPropagation()
          setOpen(!open)
        }}
        className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 grid place-items-center size-6 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all"
        style={{
          transitionDuration: "var(--motion-d1)",
          transitionTimingFunction: "var(--ease-standard)"
        }}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Project actions"
          className="absolute right-0 top-full mt-2 w-40 origin-top-right rounded-2xl border border-slate-200 bg-white shadow-lg focus:outline-none z-50 animate-menu-in"
        >
          <div className="py-1">
            {menuItems.map((item, idx) => (
              <button
                key={item.id}
                role="menuitem"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={(e) => {
                  e.stopPropagation()
                  handleAction(item.id)
                }}
                className={`w-full px-3 py-2 text-left text-sm transition-colors ${
                  activeIndex === idx
                    ? item.danger
                      ? "bg-rose-50 text-rose-700"
                      : "bg-indigo-50 text-slate-900"
                    : item.danger
                    ? "text-rose-600 hover:bg-rose-50"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Motion styles */}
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
    </div>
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
          {userDoc?.photoURL ? (
            <img
              src={userDoc.photoURL}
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
