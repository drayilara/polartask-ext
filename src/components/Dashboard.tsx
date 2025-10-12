import { useState, useCallback } from "react"
import DashHeader from "./DashHeader"
import DashProjects from "./DashProjects"
import MyTasksView from "./MyTasksView"
import Modal from "./Modal"
import InviteMember from "./InviteMember"
import SettingsModal from "./SettingsModal"
import GetHelpModal from "./GetHelpModal"
import GiveFeedbackModal from "./GiveFeedbackModal"
import ToastContainer from "./Toast"
import ActiveFilterBadges from "./ActiveFilterBadges"
import { ToastProvider } from "~/context/ToastContext"
import { useTaskFilters } from "~/hooks/useTaskFilters"
import { useUser } from "~/hooks/useUser"
import { useProjects } from "~/hooks/useProjects"

type ViewMode = "team" | "my-tasks"

export default function DashboardWrapper() {
  const [inviteModalOpen, setInviteModalOpen] = useState<boolean>(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false)
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState<boolean>(false)
  const [viewMode, setViewMode] = useState<ViewMode>("team")

  // User and projects
  const { userDoc } = useUser()
  const { projects, setActiveProject } = useProjects(userDoc?.activeWorkspaceId)

  // Filter controls
  const filterControls = useTaskFilters()

  // State for task counts and tags (passed up from child components)
  const [taskCounts, setTaskCounts] = useState({ total: 0, filtered: 0 })
  const [availableTags, setAvailableTags] = useState<string[]>([])

  // Project state for header (lifted from DashProjects)
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [projectModalState, setProjectModalState] = useState<{ type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }>({ type: null })

  // Memoize callbacks to prevent infinite loops
  const handleTaskCountsChange = useCallback((counts: { total: number; filtered: number }) => {
    setTaskCounts(counts)
  }, [])

  const handleAvailableTagsChange = useCallback((tags: string[]) => {
    setAvailableTags(tags)
  }, [])

  const handleOpenInviteModal = () => {
    console.log("clicked open modal")
    setInviteModalOpen(true)
  }

  const handleOpenSettingsModal = () => {
    setSettingsModalOpen(true)
  }

  const handleOpenHelpModal = () => {
    setHelpModalOpen(true)
  }

  const handleOpenFeedbackModal = () => {
    setFeedbackModalOpen(true)
  }

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode)
  }

  const handleProjectChange = useCallback(async (projectId: string) => {
    if (!userDoc?.uid) return
    setActiveProjectId(projectId)
    try {
      await setActiveProject(userDoc.uid, projectId)
    } catch (error) {
      console.error("Failed to set active project:", error)
    }
  }, [userDoc?.uid, setActiveProject])

  const handleAddProject = useCallback(() => {
    setProjectModalState({ type: "create" })
  }, [])

  const handleEditProject = useCallback((project: { id: string; name: string }) => {
    setProjectModalState({ type: "edit", project })
  }, [])

  const handleDeleteProject = useCallback((project: { id: string; name: string }) => {
    setProjectModalState({ type: "delete", project })
  }, [])

  return (
    <ToastProvider>
      <div className="flex flex-col h-screen w-full bg-slate-50 overflow-x-auto overflow-y-hidden">
        <Modal
          open={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          ariaLabel="Invite Member"
        >
          <InviteMember onClose={() => setInviteModalOpen(false)} />
        </Modal>

        <SettingsModal
          open={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
        />

        <GetHelpModal
          open={helpModalOpen}
          onClose={() => setHelpModalOpen(false)}
        />

        <GiveFeedbackModal
          open={feedbackModalOpen}
          onClose={() => setFeedbackModalOpen(false)}
        />

        <div className="flex flex-col flex-1 min-w-[1200px] overflow-hidden">
          <DashHeader
          onInviteMemberClick={handleOpenInviteModal}
          onSettingsClick={handleOpenSettingsModal}
          onGetHelpClick={handleOpenHelpModal}
          onGiveFeedbackClick={handleOpenFeedbackModal}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          filterControls={filterControls}
          totalTaskCount={taskCounts.total}
          filteredTaskCount={taskCounts.filtered}
          availableTags={availableTags}
          activeProjectId={activeProjectId}
          onProjectChange={handleProjectChange}
          onAddProject={handleAddProject}
          onEditProject={handleEditProject}
          onDeleteProject={handleDeleteProject}
          projects={projects}
          userDoc={userDoc}
        />

        <ActiveFilterBadges filterControls={filterControls} />

        {viewMode === "team" ? (
          <DashProjects
            filterControls={filterControls}
            onTaskCountsChange={handleTaskCountsChange}
            onAvailableTagsChange={handleAvailableTagsChange}
            activeProjectId={activeProjectId}
            onActiveProjectIdChange={setActiveProjectId}
            projectModalState={projectModalState}
            onProjectModalStateChange={setProjectModalState}
          />
        ) : (
          <MyTasksView
            filterControls={filterControls}
            onTaskCountsChange={handleTaskCountsChange}
            onAvailableTagsChange={handleAvailableTagsChange}
          />
        )}

          <ToastContainer />
        </div>
      </div>
    </ToastProvider>
  )
}
