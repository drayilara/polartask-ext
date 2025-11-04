import { useState, useCallback, useEffect, useMemo } from "react"
import DashHeader from "./DashHeader"
import DashProjects from "./DashProjects"
import MyTasksView from "./MyTasksView"
import Modal from "./Modal"
import InviteMember from "./InviteMember"
import SettingsDrawer from "./SettingsDrawer"
import GetHelpModal from "./GetHelpModal"
import GiveFeedbackModal from "./GiveFeedbackModal"
import ConfirmDialog from "./ConfirmDialog"
import ToastContainer from "./Toast"
import ActiveFilterBadges from "./ActiveFilterBadges"
import { ToastProvider } from "~/context/ToastContext"
import { useTaskFilters } from "~/hooks/useTaskFilters"
import { useUser } from "~/hooks/useUser"
import { useProjects } from "~/hooks/useProjects"
import { useWorkspaces } from "~/hooks/useWorkspaces"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useAuth } from "~/hooks/useAuth"
import { useToast } from "~/hooks/useToast"
import { track } from "~/utils/analytics"

type ViewMode = "team" | "my-tasks"

export default function DashboardWrapper() {
  const [inviteModalOpen, setInviteModalOpen] = useState<boolean>(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false)
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState<boolean>(false)
  const [viewMode, setViewMode] = useState<ViewMode>("team")

  // User and workspaces
  const { userDoc } = useUser()
  const { hardLogOut } = useAuth()
  const { showToast } = useToast()
  const { workspaces, createWorkspace, updateWorkspace, deleteWorkspace, switchWorkspace } = useWorkspaces(userDoc?.uid)
  const { projects, createProject, updateProject, deleteProject, setActiveProject } = useProjects(userDoc?.activeWorkspaceId)
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)

  // Filter controls
  const filterControls = useTaskFilters()

  // Check if current user is admin/owner for invite permissions
  const currentUserMember = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid),
    [members, userDoc?.uid]
  )
  const isAdmin = currentUserMember?.role === "owner" || currentUserMember?.role === "admin"

  // State for task counts and tags (passed up from child components)
  const [taskCounts, setTaskCounts] = useState({ total: 0, filtered: 0 })
  const [availableTags, setAvailableTags] = useState<string[]>([])

  // Workspace state
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [workspaceModalState, setWorkspaceModalState] = useState<{ type: "create" | "edit" | "delete" | null; workspace?: { id: string; name: string } }>({ type: null })
  const [workspaceName, setWorkspaceName] = useState("")

  // Project state for header (lifted from DashProjects)
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [projectModalState, setProjectModalState] = useState<{ type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }>({ type: null })
  const [projectName, setProjectName] = useState("")
  const [lastCreatedProjectId, setLastCreatedProjectId] = useState<string | null>(null)

  // Sync activeWorkspaceId with userDoc on mount
  useEffect(() => {
    if (userDoc?.activeWorkspaceId) {
      setActiveWorkspaceId(userDoc.activeWorkspaceId)
    }
  }, [userDoc?.activeWorkspaceId])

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

    // Track help modal opened
    track.helpModalOpened()
  }

  const handleOpenFeedbackModal = () => {
    setFeedbackModalOpen(true)

    // Track feedback modal opened
    track.feedbackModalOpened()
  }

  const handleLogOut = () => {
    hardLogOut()
  }

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode)

    // Track view switch
    if (activeWorkspaceId) {
      track.viewSwitched(
        mode === 'my-tasks' ? 'myTasks' : 'team',
        activeWorkspaceId
      )
    }
  }

  const handleProjectChange = useCallback(async (projectId: string) => {
    if (!userDoc?.uid || !activeWorkspaceId) return
    setActiveProjectId(projectId)
    try {
      await setActiveProject(activeWorkspaceId, userDoc.uid, projectId)

      // Track project switch
      track.projectSwitched(projectId, activeWorkspaceId)
    } catch (error) {
      console.error("Failed to set active project:", error)
    }
  }, [userDoc?.uid, activeWorkspaceId, setActiveProject])

  const handleAddProject = useCallback(() => {
    setProjectName("")
    setProjectModalState({ type: "create" })
  }, [])

  const handleEditProject = useCallback((project: { id: string; name: string }) => {
    setProjectName(project.name)
    setProjectModalState({ type: "edit", project })
  }, [])

  const handleDeleteProject = useCallback((project: { id: string; name: string }) => {
    setProjectModalState({ type: "delete", project })
  }, [])

  // Workspace handlers
  const handleWorkspaceChange = useCallback(async (workspaceId: string) => {
    if (!userDoc?.uid || workspaceId === activeWorkspaceId) return

    try {
      // Switch workspace in DB (updates user.activeWorkspaceId)
      await switchWorkspace(userDoc.uid, workspaceId)

      // Update local state
      setActiveWorkspaceId(workspaceId)

      // Reset project selection (will be set by DashProjects when projects load)
      setActiveProjectId(null)

      // Track workspace switch
      track.workspaceSwitched(workspaceId)
    } catch (error) {
      console.error("Failed to switch workspace:", error)
      alert("Failed to switch workspace. Please try again.")
    }
  }, [userDoc?.uid, activeWorkspaceId, switchWorkspace])

  const handleAddWorkspace = useCallback(() => {
    setWorkspaceName("")
    setWorkspaceModalState({ type: "create" })
  }, [])

  const handleEditWorkspace = useCallback((workspace: { id: string; name: string }) => {
    setWorkspaceName(workspace.name)
    setWorkspaceModalState({ type: "edit", workspace })
  }, [])

  const handleDeleteWorkspace = useCallback((workspace: { id: string; name: string }) => {
    setWorkspaceModalState({ type: "delete", workspace })
  }, [])

  const closeWorkspaceModal = useCallback(() => {
    setWorkspaceModalState({ type: null })
    setWorkspaceName("")
  }, [])

  const handleCreateWorkspace = async () => {
    if (!workspaceName?.trim() || !userDoc?.uid) {
      return
    }

    try {
      const workspaceId = await createWorkspace(userDoc.uid, workspaceName.trim())

      // Track workspace creation
      track.workspaceCreated(workspaceId, workspaceName.trim())

      closeWorkspaceModal()
    } catch (error) {
      console.error("Failed to create workspace:", error)
      showToast({
        type: "error",
        message: "Failed to create workspace. Please try again.",
        duration: 5000
      })
    }
  }

  const handleUpdateWorkspace = async () => {
    if (!workspaceName?.trim() || !workspaceModalState.workspace) {
      return
    }

    try {
      await updateWorkspace(workspaceModalState.workspace.id, {
        name: workspaceName.trim()
      })

      // Track workspace update
      track.workspaceUpdated(workspaceModalState.workspace.id)

      closeWorkspaceModal()
    } catch (error) {
      console.error("Failed to update workspace:", error)
      showToast({
        type: "error",
        message: "Failed to update workspace. Please try again.",
        duration: 5000
      })
    }
  }

  const handleDeleteWorkspaceConfirm = async () => {
    if (!workspaceModalState.workspace || !userDoc?.uid) {
      return
    }

    const workspaceId = workspaceModalState.workspace.id

    try {
      await deleteWorkspace(workspaceId, userDoc.uid)

      // Track workspace deletion
      track.workspaceDeleted(workspaceId)

      // If deleting the active workspace, switch to another one
      if (activeWorkspaceId === workspaceId) {
        if (workspaces.length > 1) {
          // Switch to another workspace
          const nextWorkspace = workspaces.find((w) => w.id !== workspaceId)
          if (nextWorkspace) {
            await switchWorkspace(userDoc.uid, nextWorkspace.id)
            setActiveWorkspaceId(nextWorkspace.id)
          }
        } else {
          // This was the last workspace, clear activeWorkspaceId
          setActiveWorkspaceId(null)
        }
      }

      closeWorkspaceModal()
    } catch (error: any) {
      console.error("Failed to delete workspace:", error)

      // Check if it's a permission error
      if (error?.message?.includes("Permission denied")) {
        showToast({
          type: "error",
          message: "Only workspace owners or admins can delete workspaces",
          duration: 5000
        })
      } else {
        showToast({
          type: "error",
          message: "Failed to delete workspace. Please try again.",
          duration: 5000
        })
      }

      closeWorkspaceModal()
    }
  }

  // Project modal handlers
  const closeProjectModal = useCallback(() => {
    setProjectModalState({ type: null })
    setProjectName("")
  }, [])

  const handleCreateProjectConfirm = async () => {
    if (!projectName?.trim() || !userDoc?.activeWorkspaceId || !userDoc?.uid) {
      return
    }

    try {
      const newProjectId = await createProject(
        userDoc.activeWorkspaceId,
        userDoc.uid,
        projectName.trim()
      )
      setActiveProjectId(newProjectId)
      setLastCreatedProjectId(newProjectId)

      // Track project creation
      track.projectCreated(newProjectId, userDoc.activeWorkspaceId)

      closeProjectModal()
    } catch (error) {
      console.error("Failed to create project:", error)
      showToast({
        type: "error",
        message: "Failed to create project. Please try again.",
        duration: 5000
      })
    }
  }

  const handleUpdateProjectConfirm = async () => {
    if (
      !projectName?.trim() ||
      !projectModalState.project ||
      !userDoc?.activeWorkspaceId
    ) {
      return
    }

    try {
      await updateProject(userDoc.activeWorkspaceId, projectModalState.project.id, {
        name: projectName.trim()
      })

      // Track project update
      track.projectUpdated(projectModalState.project.id, userDoc.activeWorkspaceId)

      closeProjectModal()
    } catch (error) {
      console.error("Failed to update project:", error)
      showToast({
        type: "error",
        message: "Failed to update project. Please try again.",
        duration: 5000
      })
    }
  }

  const handleDeleteProjectConfirm = async () => {
    if (!projectModalState.project || !userDoc?.activeWorkspaceId) {
      return
    }

    try {
      await deleteProject(userDoc.activeWorkspaceId, projectModalState.project.id)

      // Track project deletion
      track.projectDeleted(projectModalState.project.id, userDoc.activeWorkspaceId)

      // If deleting the active project, switch to another one or clear if it's the last project
      if (activeProjectId === projectModalState.project.id) {
        if (projects.length > 1) {
          // Switch to another project
          const nextProject = projects.find((p) => p.id !== projectModalState.project.id)
          if (nextProject && userDoc?.uid && userDoc?.activeWorkspaceId) {
            await setActiveProject(userDoc.activeWorkspaceId, userDoc.uid, nextProject.id)
            setActiveProjectId(nextProject.id)
          }
        } else {
          // This was the last project, clear activeProjectId
          setActiveProjectId(null)
          if (userDoc?.uid && userDoc?.activeWorkspaceId) {
            await setActiveProject(userDoc.activeWorkspaceId, userDoc.uid, null)
          }
        }
      }

      closeProjectModal()
    } catch (error) {
      console.error("Failed to delete project:", error)
      showToast({
        type: "error",
        message: "Failed to delete project. Please try again.",
        duration: 5000
      })
    }
  }

  return (
    <ToastProvider>
      <div className="flex flex-col h-screen min-w-full bg-slate-50 overflow-x-auto">
        <Modal
          open={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          ariaLabel="Invite Member"
        >
          <InviteMember onClose={() => setInviteModalOpen(false)} />
        </Modal>

        <SettingsDrawer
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

        {/* Create/Edit Workspace Modal */}
        {(workspaceModalState.type === "create" || workspaceModalState.type === "edit") && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-label={workspaceModalState.type === "create" ? "Create Workspace" : "Edit Workspace"}
          >
            {/* Backdrop */}
            <div
              onClick={closeWorkspaceModal}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
            />

            {/* Modal Panel */}
            <div className="absolute inset-0 grid place-items-center p-4">
              <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
                {/* Header */}
                <div className="p-5 pb-4 flex items-start justify-between border-b border-slate-200">
                  <div className="min-w-0">
                    <h2 className="text-xl font-semibold text-slate-900">
                      {workspaceModalState.type === "create" ? "Create Workspace" : "Edit Workspace"}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      {workspaceModalState.type === "create"
                        ? "Create a new workspace to organize your teams"
                        : "Update your workspace name"}
                    </p>
                  </div>
                  <button
                    className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
                    aria-label="Close"
                    onClick={closeWorkspaceModal}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>

                {/* Body */}
                <div className="px-5 py-4">
                  <label htmlFor="workspace-name" className="text-sm font-medium text-slate-900">
                    Workspace Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="mt-2">
                    <input
                      id="workspace-name"
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Enter workspace name"
                      maxLength={60}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-[120ms]"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && workspaceName.trim()) {
                          workspaceModalState.type === "create"
                            ? handleCreateWorkspace()
                            : handleUpdateWorkspace()
                        }
                        if (e.key === "Escape") {
                          closeWorkspaceModal()
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Footer */}
                <div className="p-5 pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                  <button
                    onClick={closeWorkspaceModal}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={
                      workspaceModalState.type === "create"
                        ? handleCreateWorkspace
                        : handleUpdateWorkspace
                    }
                    disabled={!workspaceName.trim()}
                    className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                      workspaceName.trim()
                        ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                        : "bg-slate-200 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {workspaceModalState.type === "create" ? "Create Workspace" : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Workspace Confirmation */}
        <ConfirmDialog
          open={workspaceModalState.type === "delete"}
          onClose={closeWorkspaceModal}
          onConfirm={handleDeleteWorkspaceConfirm}
          title="Delete workspace"
          entityName={workspaceModalState.workspace?.name}
          description="All projects and tasks in this workspace will be permanently deleted. This action cannot be undone."
          confirmText="Delete"
        />

        {/* Create/Edit Project Modal */}
        {(projectModalState.type === "create" || projectModalState.type === "edit") && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-label={projectModalState.type === "create" ? "Create Project" : "Edit Project"}
          >
            {/* Backdrop */}
            <div
              onClick={closeProjectModal}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-[fade-in_var(--motion-d2)_var(--ease-standard)_both]"
            />

            {/* Modal Panel */}
            <div className="absolute inset-0 grid place-items-center p-4">
              <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.10)] animate-[scale-in_var(--motion-d3)_var(--ease-standard)_both]">
                {/* Header */}
                <div className="p-5 pb-4 flex items-start justify-between border-b border-slate-200">
                  <div className="min-w-0">
                    <h2 className="text-xl font-semibold text-slate-900">
                      {projectModalState.type === "create" ? "Create Project" : "Edit Project"}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      {projectModalState.type === "create"
                        ? "Create a new project to organize your tasks"
                        : "Update your project name"}
                    </p>
                  </div>
                  <button
                    className="grid place-items-center size-9 rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
                    aria-label="Close"
                    onClick={closeProjectModal}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>

                {/* Body */}
                <div className="px-5 py-4">
                  <label htmlFor="project-name" className="text-sm font-medium text-slate-900">
                    Project Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="mt-2">
                    <input
                      id="project-name"
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Enter project name"
                      maxLength={60}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-[120ms]"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && projectName.trim()) {
                          projectModalState.type === "create"
                            ? handleCreateProjectConfirm()
                            : handleUpdateProjectConfirm()
                        }
                        if (e.key === "Escape") {
                          closeProjectModal()
                        }
                      }}
                    />
                  </div>
                </div>

                {/* Footer */}
                <div className="p-5 pt-3 flex items-center justify-end gap-2 border-t border-slate-200">
                  <button
                    onClick={closeProjectModal}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={
                      projectModalState.type === "create"
                        ? handleCreateProjectConfirm
                        : handleUpdateProjectConfirm
                    }
                    disabled={!projectName.trim()}
                    className={`rounded-xl px-4 py-2 text-sm font-medium shadow focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-[120ms] ${
                      projectName.trim()
                        ? "bg-indigo-600 text-white hover:bg-indigo-500 focus:ring-indigo-400 active:scale-[0.98]"
                        : "bg-slate-200 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {projectModalState.type === "create" ? "Create Project" : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Project Confirmation */}
        <ConfirmDialog
          open={projectModalState.type === "delete"}
          onClose={closeProjectModal}
          onConfirm={handleDeleteProjectConfirm}
          title="Delete project"
          entityName={projectModalState.project?.name}
          description="All tasks in this project will also be deleted. This action can't be undone."
          confirmText="Delete"
        />

        <div className="flex flex-col flex-1 min-w-[1200px] overflow-x-auto">
          <DashHeader
          onInviteMemberClick={handleOpenInviteModal}
          onSettingsClick={handleOpenSettingsModal}
          onGetHelpClick={handleOpenHelpModal}
          onGiveFeedbackClick={handleOpenFeedbackModal}
          onLogOut={handleLogOut}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          filterControls={filterControls}
          totalTaskCount={taskCounts.total}
          filteredTaskCount={taskCounts.filtered}
          availableTags={availableTags}
          activeWorkspaceId={activeWorkspaceId}
          onWorkspaceChange={handleWorkspaceChange}
          onAddWorkspace={handleAddWorkspace}
          onEditWorkspace={handleEditWorkspace}
          onDeleteWorkspace={handleDeleteWorkspace}
          workspaces={workspaces}
          activeProjectId={activeProjectId}
          onProjectChange={handleProjectChange}
          onAddProject={handleAddProject}
          onEditProject={handleEditProject}
          onDeleteProject={handleDeleteProject}
          projects={projects}
          userDoc={userDoc}
          isAdmin={isAdmin}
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
            projectModalState={projectModalState}
            onProjectModalStateChange={setProjectModalState}
            lastCreatedProjectId={lastCreatedProjectId}
          />
        )}

          <ToastContainer />
        </div>
      </div>
    </ToastProvider>
  )
}
