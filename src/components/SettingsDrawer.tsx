import { useState, useEffect } from "react"
import { Drawer } from "./Drawer"
import AccountSection from "./settings/AccountSection"
import WorkspaceGeneralSection from "./settings/WorkspaceGeneralSection"
import PeopleManagementSection from "./settings/PeopleManagementSection"
import NotificationsSection from "./settings/NotificationsSection"
import BillingSection from "./settings/BillingSection"
import BoardsSection from "./settings/BoardsSection"
import { useUser } from "~/hooks/useUser"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import { useProjects } from "~/hooks/useProjects"
import { useWorkspace } from "~/hooks/useWorkspace"
import { LayoutGrid, ChevronRight } from "lucide-react"
import type { WorkspaceWithRole } from "~/hooks/useWorkspaces"

type SettingsDrawerProps = {
  open: boolean
  onClose: () => void
  // Workspace management props
  workspaces: WorkspaceWithRole[]
  activeWorkspaceId: string | null
  onWorkspaceChange: (workspaceId: string) => void
  onAddWorkspace: () => void
  onEditWorkspace: (workspace: { id: string; name: string }) => void
  onDeleteWorkspace: (workspace: { id: string; name: string }) => void
}

type TabId = "account" | "workspace" | "people" | "notifications" | "billing"

type Tab = {
  id: TabId
  label: string
  section?: "ACCOUNT" | "WORKSPACE"
  icon: (isActive: boolean) => JSX.Element
}

const tabs: Tab[] = [
  {
    id: "account",
    label: "Account",
    section: "ACCOUNT",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    )
  },
  {
    id: "workspace",
    label: "Workspace",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    )
  },
  {
    id: "people",
    label: "People",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    )
  },
  {
    id: "notifications",
    label: "Notifications",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    )
  },
  {
    id: "billing",
    label: "Billing",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    )
  }
]

/* ---------- Content Components ---------- */

type AccountContentProps = {
  workspaces: WorkspaceWithRole[]
  activeWorkspaceId: string | null
  onWorkspaceChange: (workspaceId: string) => void
  onAddWorkspace: () => void
  onEditWorkspace: (workspace: { id: string; name: string }) => void
  onDeleteWorkspace: (workspace: { id: string; name: string }) => void
}

function AccountContent({
  workspaces,
  activeWorkspaceId,
  onWorkspaceChange,
  onAddWorkspace,
  onEditWorkspace,
  onDeleteWorkspace
}: AccountContentProps) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Account</h2>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <AccountSection
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          onWorkspaceChange={onWorkspaceChange}
          onAddWorkspace={onAddWorkspace}
          onEditWorkspace={onEditWorkspace}
          onDeleteWorkspace={onDeleteWorkspace}
        />
      </div>
    </div>
  )
}

function WorkspaceContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Workspace</h2>
      <WorkspaceGeneralSection />
    </div>
  )
}

function PeopleContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">People</h2>
      <PeopleManagementSection />
    </div>
  )
}

function NotificationsContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Notifications</h2>
      <NotificationsSection />
    </div>
  )
}

function BillingContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Billing</h2>
      <BillingSection />
    </div>
  )
}

type BoardsContentProps = {
  boardId: string | null
  boardName: string | null
  onBoardDeleted: () => void
}

function BoardsContent({ boardId, boardName, onBoardDeleted }: BoardsContentProps) {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">
        {boardName ? `Board: ${boardName.charAt(0).toUpperCase() + boardName.slice(1)}` : "Boards"}
      </h2>
      <BoardsSection boardId={boardId} onBoardDeleted={onBoardDeleted} />
    </div>
  )
}

export default function SettingsDrawer({
  open,
  onClose,
  workspaces,
  activeWorkspaceId,
  onWorkspaceChange,
  onAddWorkspace,
  onEditWorkspace,
  onDeleteWorkspace
}: SettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabId>("account")
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(null)
  const [boardsExpanded, setBoardsExpanded] = useState(false)
  const { userDoc } = useUser()
  const { role } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid, userDoc?.boardOnlyAccess)
  const { projects: boards } = useProjects(userDoc?.activeWorkspaceId)
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)

  // Check if user is admin or owner
  const isAdminOrOwner = role === "admin" || role === "owner"

  // Check if workspace is expired
  const isExpired = workspace?.plan === "expired"

  // Force billing tab when workspace is expired
  useEffect(() => {
    if (isExpired && activeTab !== "billing") {
      setActiveTab("billing")
      setSelectedBoardId(null)
    }
  }, [isExpired, activeTab])

  // Sort boards alphabetically
  const sortedBoards = [...boards].sort((a, b) => a.name.localeCompare(b.name))

  // Get selected board name
  const selectedBoard = sortedBoards.find(b => b.id === selectedBoardId)

  // Filter tabs based on role and workspace status
  // When expired: only show billing tab
  // Otherwise: only show workspace, people, and billing to admins/owners
  const availableTabs = tabs.filter(tab => {
    if (isExpired) {
      return tab.id === "billing"
    }
    if (tab.id === "workspace" || tab.id === "people" || tab.id === "billing") {
      return isAdminOrOwner
    }
    return true
  })

  // Handle board selection
  const handleBoardSelect = (boardId: string) => {
    setSelectedBoardId(boardId)
    setActiveTab("account") // Clear active tab to show board content
  }

  // Handle board deleted
  const handleBoardDeleted = () => {
    setSelectedBoardId(null)
  }

  return (
    <Drawer
      isOpen={open}
      onClose={onClose}
      title="Settings"
    >
      <div className="flex h-full -mx-6 -mt-6 mb-0">
        {/* Sidebar Navigation */}
        <div className="w-64 flex-shrink-0 bg-slate-50 border-r border-slate-200 flex flex-col overflow-hidden">
          <div className="py-6">
            {/* Account Section */}
            <div className="mb-6">
              <div className="px-6 mb-2">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  ACCOUNT
                </h4>
              </div>
              <nav className="space-y-1 px-3">
                {availableTabs
                  .filter((tab) => tab.section === "ACCOUNT")
                  .map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveTab(tab.id)
                        setSelectedBoardId(null) // Clear board selection
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                        activeTab === tab.id && !selectedBoardId
                          ? "bg-indigo-100 text-indigo-700 font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                      style={{
                        transitionDuration: "var(--motion-d1)",
                        transitionTimingFunction: "var(--ease-standard)"
                      }}
                    >
                      {tab.icon(activeTab === tab.id)}
                      <span>{tab.label}</span>
                    </button>
                  ))}
              </nav>
            </div>

            {/* Workspace Section */}
            <div>
              <div className="px-6 mb-2">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  WORKSPACE
                </h4>
              </div>
              <nav className="space-y-1 px-3">
                {availableTabs
                  .filter((tab) => tab.section === "WORKSPACE")
                  .map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveTab(tab.id)
                        setSelectedBoardId(null) // Clear board selection
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                        activeTab === tab.id && !selectedBoardId
                          ? "bg-indigo-100 text-indigo-700 font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                      style={{
                        transitionDuration: "var(--motion-d1)",
                        transitionTimingFunction: "var(--ease-standard)"
                      }}
                    >
                      {tab.icon(activeTab === tab.id)}
                      <span>{tab.label}</span>
                    </button>
                  ))}
              </nav>
            </div>

            {/* Boards Section - Admin/Owner only, hidden when expired */}
            {isAdminOrOwner && !isExpired && sortedBoards.length > 0 && (
              <div className="mt-6">
                {/* Collapsible header */}
                <button
                  onClick={() => setBoardsExpanded(!boardsExpanded)}
                  className="w-full px-6 mb-2 flex items-center gap-1.5 hover:opacity-80 transition-opacity"
                >
                  <ChevronRight
                    className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${
                      boardsExpanded ? "rotate-90" : ""
                    }`}
                  />
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    BOARDS
                  </h4>
                  <span className="text-xs text-slate-400 ml-1">({sortedBoards.length})</span>
                </button>

                {/* Collapsible board list */}
                {boardsExpanded && (
                  <nav className="space-y-1 px-3 max-h-[250px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent">
                    {sortedBoards.map((board) => (
                      <button
                        key={board.id}
                        onClick={() => handleBoardSelect(board.id)}
                        className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                          selectedBoardId === board.id
                            ? "bg-indigo-100 text-indigo-700 font-medium"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                        style={{
                          transitionDuration: "var(--motion-d1)",
                          transitionTimingFunction: "var(--ease-standard)"
                        }}
                      >
                        <LayoutGrid className="w-4 h-4" />
                        <span className="truncate">{board.name.charAt(0).toUpperCase() + board.name.slice(1)}</span>
                      </button>
                    ))}
                  </nav>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Show board content when a board is selected */}
            {selectedBoardId ? (
              <BoardsContent
                boardId={selectedBoardId}
                boardName={selectedBoard?.name || null}
                onBoardDeleted={handleBoardDeleted}
              />
            ) : (
              <>
                {activeTab === "account" && (
                  <AccountContent
                    workspaces={workspaces}
                    activeWorkspaceId={activeWorkspaceId}
                    onWorkspaceChange={onWorkspaceChange}
                    onAddWorkspace={onAddWorkspace}
                    onEditWorkspace={onEditWorkspace}
                    onDeleteWorkspace={onDeleteWorkspace}
                  />
                )}
                {activeTab === "workspace" && isAdminOrOwner && <WorkspaceContent />}
                {activeTab === "people" && isAdminOrOwner && <PeopleContent />}
                {activeTab === "notifications" && <NotificationsContent />}
                {activeTab === "billing" && <BillingContent />}
              </>
            )}
          </div>
        </div>
      </div>
    </Drawer>
  )
}