import { useState, useCallback, useEffect, useMemo, useRef } from "react"
import DashHeader from "./DashHeader"
import DashProjects from "./DashProjects"
import MyTasksView from "./MyTasksView"
import Modal from "./Modal"
import InviteMember from "./InviteMember"
import SettingsDrawer from "./SettingsDrawer"
import GetHelpModal from "./GetHelpModal"
import GiveFeedbackModal from "./GiveFeedbackModal"
import FilterDialog from "./FilterDialog"
import SaveFilterDialog from "./SaveFilterDialog"
import ConfirmDialog from "./ConfirmDialog"
import Portal from "./Portal"
import ToastContainer from "./Toast"
import ActiveFilterBadges from "./ActiveFilterBadges"
import ExpiredTrialModal from "./ExpiredTrialModal"
import { TrialBanner } from "./TrialBanner"
import CreateTaskDrawer from "./CreateTaskDrawer"
import { ToastProvider } from "~/context/ToastContext"
import { useTaskFilters } from "~/hooks/useTaskFilters"
import { useSavedFilters } from "~/hooks/useSavedFilters"
import { useUser } from "~/hooks/useUser"
import { useProjects } from "~/hooks/useProjects"
import { useWorkspaces } from "~/hooks/useWorkspaces"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useCombinedMembers } from "~/hooks/useCombinedMembers"
import { useWorkspaceTags } from "~/hooks/useWorkspaceTags"
import { useCombinedTags } from "~/hooks/useCombinedTags"
import { useAllProjectTags } from "~/hooks/useAllProjectTags"
import { useAuth } from "~/hooks/useAuth"
import { useToast } from "~/hooks/useToast"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"
import { useUninstallTracking } from "~/hooks/useUninstallTracking"
import { track } from "~/utils/analytics"
import { DEFAULT_STATUSES, type StatusDefinition, type TaskDoc, getTaskById, updateTask } from "~/utils/db"
import { db } from "~/utils/firebase"
import { canCreateProject, canAddMember } from "~/utils/planLimits"
import { API_BASE_URL } from "~/constants/config"
import type { SavedFilter, TaskFilterState } from "~/types/filters"
import {
  migrateCommentCounts,
  hasMigrationRun,
  markMigrationComplete,
  getCommentCountMigrationKey
} from "~/utils/migrations"

type DashboardWrapperProps = {
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
}

export default function DashboardWrapper({
  inReadOnlyMode,
  onTriggerReadOnlyModal
}: DashboardWrapperProps = {}) {
  const [inviteModalOpen, setInviteModalOpen] = useState<boolean>(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false)
  const [helpModalOpen, setHelpModalOpen] = useState<boolean>(false)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState<boolean>(false)
  const [upgradeModalOpen, setUpgradeModalOpen] = useState<boolean>(false)
  const [filterDialogOpen, setFilterDialogOpen] = useState<boolean>(false)
  const [saveFilterDialogOpen, setSaveFilterDialogOpen] = useState<boolean>(false)
  const [editingFilter, setEditingFilter] = useState<SavedFilter | null>(null)
  const [viewMode, setViewMode] = useState<"team" | "my-tasks" | "workspace">("my-tasks")
  const [layoutMode, setLayoutMode] = useState<"grid" | "list">("grid")
  const [myTasksLayoutMode, setMyTasksLayoutMode] = useState<"grid" | "list">("grid")
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null)

  // Notification task drawer state (opens task without context switching)
  const [notificationTask, setNotificationTask] = useState<TaskDoc | null>(null)
  const [notificationTaskDrawerOpen, setNotificationTaskDrawerOpen] = useState(false)
  const [notificationTaskLoading, setNotificationTaskLoading] = useState(false)

  // User and workspaces
  const { userDoc } = useUser()
  const { signOutUser } = useAuth()
  const { showToast } = useToast()
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)
  const { workspaces, createWorkspace, updateWorkspace, deleteWorkspace, switchWorkspace } = useWorkspaces(userDoc?.uid)
  const { projects, createProject, updateProject, deleteProject, setActiveProject, isBoardOnlyUser } = useProjects(userDoc?.activeWorkspaceId, userDoc?.boardOnlyAccess)
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const workspaceTags = useWorkspaceTags(userDoc?.activeWorkspaceId)
  const { role } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid, userDoc?.boardOnlyAccess)

  // For board-only users: create synthetic workspace entry if workspaces is empty
  // This ensures the workspace name shows in the dropdown
  const effectiveWorkspaces = useMemo(() => {
    if (workspaces.length > 0) return workspaces

    // Board-only user: workspace exists but not in memberships collection
    if (workspace && isBoardOnlyUser) {
      return [{
        id: workspace.id,
        name: workspace.name,
        ownerUid: workspace.ownerUid,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
        role: 'member' as const  // Board-only users are treated as members
      }]
    }

    return workspaces
  }, [workspaces, workspace, isBoardOnlyUser])

  // Project state for header (lifted from DashProjects) - defined early for tag hooks
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)

  // Combined members for Team View (workspace members + board-specific members)
  const { members: combinedMembers } = useCombinedMembers(
    userDoc?.activeWorkspaceId,
    activeProjectId
  )

  // Select appropriate members based on view mode (for FilterDialog)
  const filterDialogMembers = useMemo(() => {
    // Team view: show combined members for the active project
    if (viewMode === "team" && activeProjectId) {
      return combinedMembers
    }
    // My Tasks view: show all workspace members
    return members
  }, [viewMode, activeProjectId, combinedMembers, members])

  // Combined tags for Team View (workspace tags + active project tags)
  const { allTags: teamViewTags } = useCombinedTags(
    userDoc?.activeWorkspaceId,
    activeProjectId
  )

  // All project tags for My Tasks View (workspace tags + all project tags)
  const { allTags: myTasksViewTags } = useAllProjectTags(userDoc?.activeWorkspaceId)

  // Select appropriate tags based on view mode
  const availableTags = useMemo(
    () => (viewMode === "team" ? teamViewTags : myTasksViewTags),
    [viewMode, teamViewTags, myTasksViewTags]
  )

  // Track user info for uninstall notifications
  useUninstallTracking(userDoc, workspace, role)

  // Filter controls - separate for each view to prevent spillage
  const teamFilterControls = useTaskFilters()
  const myTasksFilterControls = useTaskFilters()

  // Use the appropriate filter controls based on current view
  const filterControls = useMemo(
    () => (viewMode === "team" ? teamFilterControls : myTasksFilterControls),
    [viewMode, teamFilterControls, myTasksFilterControls]
  )

  // Saved filters - separate for each view
  const teamSavedFilters = useSavedFilters(
    userDoc?.uid,
    userDoc?.activeWorkspaceId,
    "team",
    teamFilterControls,
    projects,
    members
  )
  const myTasksSavedFilters = useSavedFilters(
    userDoc?.uid,
    userDoc?.activeWorkspaceId,
    "my-tasks",
    myTasksFilterControls,
    projects,
    members
  )

  // Use the appropriate saved filters based on current view
  const savedFiltersControl = useMemo(
    () => (viewMode === "team" ? teamSavedFilters : myTasksSavedFilters),
    [viewMode, teamSavedFilters, myTasksSavedFilters]
  )

  // Check if current user is admin/owner for invite permissions
  const currentUserMember = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid),
    [members, userDoc?.uid]
  )
  const isAdmin = currentUserMember?.role === "owner" || currentUserMember?.role === "admin"

  // Get active project's statuses for filters (Team View)
  const activeProjectStatuses: StatusDefinition[] = useMemo(() => {
    if (viewMode === "my-tasks" || !activeProjectId) {
      return DEFAULT_STATUSES
    }
    const activeProject = projects.find((p) => p.id === activeProjectId)
    return activeProject?.statuses ?? DEFAULT_STATUSES
  }, [viewMode, activeProjectId, projects])

  // Calculate dynamic statuses for My Tasks View based on selected projects
  const myTasksStatuses: StatusDefinition[] = useMemo(() => {
    if (viewMode !== "my-tasks") return DEFAULT_STATUSES

    const selectedProjectIds = myTasksFilterControls.filters.projectFilter

    if (selectedProjectIds.length === 0) {
      // No projects selected - collect all unique statuses from all workspace projects
      const statusMap = new Map<string, StatusDefinition>()
      projects.forEach(project => {
        const statuses = project.statuses ?? DEFAULT_STATUSES
        statuses.forEach(status => {
          if (!statusMap.has(status.id)) {
            statusMap.set(status.id, status)
          }
        })
      })
      return Array.from(statusMap.values()).sort((a, b) => a.order - b.order)
    } else {
      // Projects selected - collect statuses only from selected projects
      const statusMap = new Map<string, StatusDefinition>()
      selectedProjectIds.forEach(projectId => {
        const project = projects.find(p => p.id === projectId)
        if (project) {
          const statuses = project.statuses ?? DEFAULT_STATUSES
          statuses.forEach(status => {
            if (!statusMap.has(status.id)) {
              statusMap.set(status.id, status)
            }
          })
        }
      })
      return Array.from(statusMap.values()).sort((a, b) => a.order - b.order)
    }
  }, [viewMode, myTasksFilterControls.filters.projectFilter.join(','), projects])

  // Determine which statuses to show in filters
  const statusesForFilters = viewMode === "my-tasks" ? myTasksStatuses : activeProjectStatuses

  // Calculate completion status IDs for Team View
  const teamViewCompletionStatusIds = useMemo(() => {
    if (viewMode !== "team" || !activeProjectId) return ["done"]
    const activeProject = projects.find((p) => p.id === activeProjectId)
    const statuses = activeProject?.statuses ?? DEFAULT_STATUSES
    return statuses.filter((s) => s.isCompletionState).map((s) => s.id)
  }, [viewMode, activeProjectId, projects])

  // State for task counts (passed up from child components)
  const [taskCounts, setTaskCounts] = useState({ total: 0, filtered: 0 })

  // Workspace state
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null)
  const [workspaceModalState, setWorkspaceModalState] = useState<{ type: "create" | "edit" | "delete" | null; workspace?: { id: string; name: string } }>({ type: null })
  const [workspaceName, setWorkspaceName] = useState("")
  const [projectModalState, setProjectModalState] = useState<{ type: "create" | "edit" | "delete" | null; project?: { id: string; name: string } }>({ type: null })
  const [projectName, setProjectName] = useState("")
  const [lastCreatedProjectId, setLastCreatedProjectId] = useState<string | null>(null)

  // Sync activeWorkspaceId with userDoc on mount
  useEffect(() => {
    if (userDoc?.activeWorkspaceId) {
      setActiveWorkspaceId(userDoc.activeWorkspaceId)
    }
  }, [userDoc?.activeWorkspaceId])

  // Initialize activeProjectId on mount or when current project becomes invalid
  useEffect(() => {
    // Skip if we already have a valid activeProjectId
    if (activeProjectId && projects.some((p) => p.id === activeProjectId)) {
      return
    }

    // Only sync on initial load or recovery
    if (!userDoc?.uid || projects.length === 0) return

    // Find candidate from member or user data
    const currentMember = members.find((m) => m.userId === userDoc.uid)
    const candidateId = currentMember?.activeProjectId || userDoc.activeProjectId

    if (candidateId && projects.some((p) => p.id === candidateId)) {
      setActiveProjectId(candidateId)
    } else {
      // Fallback to first project
      setActiveProjectId(projects[0].id)
    }
  }, [userDoc?.uid, projects, activeProjectId])

  // Load layout preference from localStorage (Team View)
  useEffect(() => {
    if (!userDoc?.uid) return
    const savedLayout = localStorage.getItem(`polartask:boardLayout:${userDoc.uid}`)
    if (savedLayout === "grid" || savedLayout === "list") {
      setLayoutMode(savedLayout)
    }
  }, [userDoc?.uid])

  // Load My Tasks layout preference from localStorage
  useEffect(() => {
    if (!userDoc?.uid) return
    const savedLayout = localStorage.getItem(`polartask:myTasksLayout:${userDoc.uid}`)
    if (savedLayout === "grid" || savedLayout === "list") {
      setMyTasksLayoutMode(savedLayout)
    }
  }, [userDoc?.uid])

  // One-time migration: Backfill comment counts for existing tasks
  useEffect(() => {
    if (!userDoc?.activeWorkspaceId) return

    const migrationKey = getCommentCountMigrationKey(userDoc.activeWorkspaceId)

    if (hasMigrationRun(migrationKey)) return

    // Run migration in background (non-blocking)
    migrateCommentCounts(db, userDoc.activeWorkspaceId)
      .then((count) => {
        if (count > 0) {
          console.log(`[Migration] Updated comment counts for ${count} tasks`)
        }
        markMigrationComplete(migrationKey)
      })
      .catch((error) => {
        console.error("[Migration] Comment count migration failed:", error)
        // Don't mark as complete so it can retry next time
      })
  }, [userDoc?.activeWorkspaceId])

  // Clear highlighted task on user interaction
  useEffect(() => {
    if (!highlightedTaskId) return

    const clearHighlight = () => setHighlightedTaskId(null)

    // Delay listener attachment to prevent the notification click from immediately clearing the highlight
    const listenerTimer = setTimeout(() => {
      // Clear on click anywhere
      document.addEventListener('click', clearHighlight)
      // Clear on scroll
      document.addEventListener('scroll', clearHighlight, true) // Use capture to catch scrolls in containers
      // Clear on keypress
      document.addEventListener('keydown', clearHighlight)
    }, 100)

    return () => {
      clearTimeout(listenerTimer)
      document.removeEventListener('click', clearHighlight)
      document.removeEventListener('scroll', clearHighlight, true)
      document.removeEventListener('keydown', clearHighlight)
    }
  }, [highlightedTaskId])

  // Memoize callbacks to prevent infinite loops
  const handleTaskCountsChange = useCallback((counts: { total: number; filtered: number }) => {
    setTaskCounts(counts)
  }, [])

  const handleOpenInviteModal = () => {
    console.log("clicked open modal")

    // Check read-only mode first
    if (inReadOnlyMode) {
      onTriggerReadOnlyModal?.()
      return
    }

    // Check plan limits before opening invite modal
    const planCheck = canAddMember(workspace, members.length)
    if (!planCheck.allowed) {
      // Show the upgrade modal
      setUpgradeModalOpen(true)
      return
    }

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

  const handleOpenSaveFilterDialog = () => {
    setEditingFilter(null)
    setSaveFilterDialogOpen(true)
  }

  const handleEditFilter = (filter: SavedFilter) => {
    setEditingFilter(filter)
    setSaveFilterDialogOpen(true)
  }

  const handleSaveFilter = async (name: string, description?: string, filterState?: TaskFilterState) => {
    if (editingFilter && userDoc?.uid) {
      // Update existing filter (name, description, and filterState if provided)
      const { updateSavedFilter } = await import("~/utils/db")
      const updates: { name: string; description?: string; filterState?: any } = {
        name,
        description
      }

      // If filterState is provided, include it in the update
      if (filterState) {
        updates.filterState = filterState
      }

      await updateSavedFilter(userDoc.uid, editingFilter.id, updates)
    } else {
      // Create new filter
      await savedFiltersControl.saveCurrentFilter(name, description)
    }
  }

  const handleLogOut = () => {
    signOutUser()
  }

  const handleViewModeChange = (mode: "team" | "my-tasks" | "workspace") => {
    setViewMode(mode)

    // Clear filters for the destination view to prevent spillage
    if (mode === "team") {
      teamFilterControls.clearAllFilters()
    } else if (mode === "my-tasks") {
      myTasksFilterControls.clearAllFilters()
    }
    // No filters to clear for workspace view

    // Track view switch
    track.viewSwitched(
      mode === 'my-tasks' ? 'myTasks' : mode === 'team' ? 'team' : 'workspace',
      activeWorkspaceId
    )
  }

  const handleLayoutModeChange = useCallback((mode: "grid" | "list") => {
    setLayoutMode(mode)
    if (userDoc?.uid) {
      localStorage.setItem(`polartask:boardLayout:${userDoc.uid}`, mode)
      track.layoutSwitched(mode, activeWorkspaceId)
    }
  }, [userDoc?.uid, activeWorkspaceId])

  const handleMyTasksLayoutModeChange = useCallback((mode: "grid" | "list") => {
    setMyTasksLayoutMode(mode)
    if (userDoc?.uid) {
      localStorage.setItem(`polartask:myTasksLayout:${userDoc.uid}`, mode)
      track.layoutSwitched(mode, activeWorkspaceId)
    }
  }, [userDoc?.uid, activeWorkspaceId])

  // Open task from notification (no context switching - just opens drawer)
  const handleOpenTaskFromNotification = useCallback(async (taskId: string, projectId: string) => {
    if (!userDoc?.activeWorkspaceId) {
      showToast({ type: "error", message: "No active workspace" })
      return
    }

    setNotificationTaskLoading(true)

    try {
      const task = await getTaskById(db, userDoc.activeWorkspaceId, projectId, taskId)

      if (task) {
        setNotificationTask(task)
        setNotificationTaskDrawerOpen(true)
      } else {
        showToast({ type: "error", message: "Task not found or was deleted" })
      }
    } catch (error) {
      console.error("Failed to fetch task from notification:", error)
      showToast({ type: "error", message: "Failed to open task" })
    } finally {
      setNotificationTaskLoading(false)
    }
  }, [userDoc?.activeWorkspaceId, showToast])

  // Handle task update from notification drawer
  const handleNotificationTaskUpdate = useCallback(async (taskId: string, data: any) => {
    if (!notificationTask || !userDoc?.activeWorkspaceId) return

    try {
      await updateTask(
        db,
        notificationTask.workspaceId,
        notificationTask.projectId,
        taskId,
        data
      )

      // Close drawer after successful update
      setNotificationTaskDrawerOpen(false)
      setNotificationTask(null)

      showToast({ type: "success", message: "Task updated" })
    } catch (error) {
      console.error("Failed to update task from notification:", error)
      showToast({ type: "error", message: "Failed to update task" })
    }
  }, [notificationTask, userDoc?.activeWorkspaceId, showToast])

  // Close notification task drawer
  const handleCloseNotificationDrawer = useCallback(() => {
    setNotificationTaskDrawerOpen(false)
    setNotificationTask(null)
  }, [])

  const handleProjectChange = useCallback(async (projectId: string) => {
    if (!userDoc?.uid || !activeWorkspaceId) return

    try {
      setActiveProjectId(projectId)
      await setActiveProject(activeWorkspaceId, userDoc.uid, projectId)

      // Validate and clean status filters for the new project
      const newProject = projects.find((p) => p.id === projectId)
      if (newProject && viewMode === "team") {
        const validStatusIds = new Set(
          (newProject.statuses ?? DEFAULT_STATUSES).map((s) => s.id)
        )

        // Get current status filters
        const currentStatusFilters = teamFilterControls.filters.statusFilter

        // Find invalid statuses (those that don't exist in the new project)
        const invalidStatuses = currentStatusFilters.filter(
          (statusId) => !validStatusIds.has(statusId)
        )

        // Remove invalid status filters
        if (invalidStatuses.length > 0) {
          invalidStatuses.forEach((statusId) => {
            teamFilterControls.toggleStatus(statusId)
          })
        }
      }

      // Track project switch
      track.projectSwitched(projectId, activeWorkspaceId)
    } catch (error) {
      console.error("Failed to set active project:", error)
    }
  }, [userDoc?.uid, activeWorkspaceId, setActiveProject, projects, teamFilterControls, viewMode])

  const handleAddProject = useCallback(() => {
    // Check if user is admin/owner before opening modal
    if (!isAdmin) {
      showToast({
        type: "error",
        message: "Only workspace admins can create projects",
        duration: 4000
      })
      return
    }
    setProjectName("")
    setProjectModalState({ type: "create" })
  }, [isAdmin, showToast])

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

    // Check read-only mode first
    if (inReadOnlyMode) {
      closeProjectModal()
      onTriggerReadOnlyModal?.()
      return
    }

    // Check plan limits before creating project
    const planCheck = canCreateProject(workspace, projects.length)
    if (!planCheck.allowed) {
      closeProjectModal()
      // Show the upgrade modal
      setUpgradeModalOpen(true)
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
          <InviteMember onClose={() => setInviteModalOpen(false)} defaultBoardId={activeProjectId} />
        </Modal>

        <SettingsDrawer
          open={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
          workspaces={effectiveWorkspaces}
          activeWorkspaceId={activeWorkspaceId}
          onWorkspaceChange={handleWorkspaceChange}
          onAddWorkspace={handleAddWorkspace}
          onEditWorkspace={handleEditWorkspace}
          onDeleteWorkspace={handleDeleteWorkspace}
        />

        <GetHelpModal
          open={helpModalOpen}
          onClose={() => setHelpModalOpen(false)}
        />

        <GiveFeedbackModal
          open={feedbackModalOpen}
          onClose={() => setFeedbackModalOpen(false)}
        />

        <ExpiredTrialModal
          open={upgradeModalOpen}
          onClose={() => setUpgradeModalOpen(false)}
          workspace={workspace}
          userId={userDoc?.uid}
          userEmail={userDoc?.email}
          userRole={role}
        />

        <FilterDialog
          open={filterDialogOpen}
          onOpenChange={setFilterDialogOpen}
          filterControls={filterControls}
          savedFiltersControl={savedFiltersControl}
          onEditFilter={handleEditFilter}
          projects={viewMode === "team" && activeProjectId ? projects.filter(p => p.id === activeProjectId) : projects}
          members={filterDialogMembers}
          availableTags={availableTags}
          viewMode={viewMode}
        />

        <SaveFilterDialog
          open={saveFilterDialogOpen}
          onClose={() => {
            setSaveFilterDialogOpen(false)
            setEditingFilter(null)
          }}
          onSave={handleSaveFilter}
          activeFilterCount={filterControls.activeFilterCount}
          mode={editingFilter ? "edit" : "create"}
          existingFilter={editingFilter}
          filterControls={filterControls}
          statuses={statusesForFilters}
          projects={projects}
          members={members}
          userDoc={userDoc}
        />

        {/* Notification Task Drawer - Opens task from notification without context switching */}
        <CreateTaskDrawer
          open={notificationTaskDrawerOpen}
          status={notificationTask?.status || "not_started"}
          task={notificationTask}
          availableTags={availableTags}
          onClose={handleCloseNotificationDrawer}
          onCreate={async () => {}} // No-op for notification drawer (edit only)
          onUpdate={handleNotificationTaskUpdate}
        />

        {/* Create/Edit Workspace Modal */}
        {(workspaceModalState.type === "create" || workspaceModalState.type === "edit") && (
          <Portal>
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center"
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

                {/* Informational Banner - only show for "create" mode */}
                {workspaceModalState.type === "create" && (
                  <div className="px-5 pt-4 pb-0">
                    <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                      <div className="flex items-start gap-2">
                        <div className="flex-shrink-0 mt-0.5">
                          <svg className="w-4 h-4 text-amber-700" viewBox="0 0 24 24" fill="none">
                            <path d="M12 8v4m0 4h.01M12 2a10 10 0 100 20 10 10 0 000-20z"
                                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                        <div>
                          <p className="text-xs text-amber-900 font-medium">
                            Most teams only need one workspace
                          </p>
                          <p className="text-xs text-amber-800 mt-1">
                            Workspaces are for separate organizations or teams. Use projects to organize work within your current workspace.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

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
          </Portal>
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
          requireTyping={workspaceModalState.workspace?.name}
        />

        {/* Create/Edit Project Modal */}
        {(projectModalState.type === "create" || projectModalState.type === "edit") && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center"
            role="dialog"
            aria-modal="true"
            aria-label={projectModalState.type === "create" ? "Create Board" : "Edit Board"}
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
                      {projectModalState.type === "create" ? "Create Board" : "Edit Board"}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      {projectModalState.type === "create"
                        ? "Create a new board to organize your tasks"
                        : "Update your board name"}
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
                  <label htmlFor="board-name" className="text-sm font-medium text-slate-900">
                    Board Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="mt-2">
                    <input
                      id="board-name"
                      type="text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Enter board name"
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
                    {projectModalState.type === "create" ? "Create Board" : "Save Changes"}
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
          title="Delete board"
          entityName={projectModalState.project?.name}
          description="All tasks in this board will also be deleted. This action can't be undone."
          confirmText="Delete"
          requireTyping={projectModalState.project?.name}
        />

        <div className="flex flex-col flex-1 min-w-[1200px] overflow-x-auto">
          <DashHeader
          onInviteMemberClick={handleOpenInviteModal}
          onSettingsClick={handleOpenSettingsModal}
          onGetHelpClick={handleOpenHelpModal}
          onGiveFeedbackClick={handleOpenFeedbackModal}
          onLogOut={handleLogOut}
          onOpenFilters={() => setFilterDialogOpen(true)}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          layoutMode={layoutMode}
          onLayoutModeChange={handleLayoutModeChange}
          myTasksLayoutMode={myTasksLayoutMode}
          onMyTasksLayoutModeChange={handleMyTasksLayoutModeChange}
          filterControls={filterControls}
          totalTaskCount={taskCounts.total}
          filteredTaskCount={taskCounts.filtered}
          availableTags={availableTags}
          statuses={statusesForFilters}
          activeWorkspaceId={activeWorkspaceId}
          onWorkspaceChange={handleWorkspaceChange}
          onAddWorkspace={handleAddWorkspace}
          onEditWorkspace={handleEditWorkspace}
          onDeleteWorkspace={handleDeleteWorkspace}
          workspaces={effectiveWorkspaces}
          activeProjectId={activeProjectId}
          onProjectChange={handleProjectChange}
          onAddProject={handleAddProject}
          onEditProject={handleEditProject}
          onDeleteProject={handleDeleteProject}
          projects={projects}
          userDoc={userDoc}
          isAdmin={isAdmin}
          onOpenTaskFromNotification={handleOpenTaskFromNotification}
        />

        {/* Trial Banner - only shown during trial period for admin/owner */}
        {workspace && (
          <TrialBanner
            workspace={workspace}
            userId={userDoc?.uid ?? null}
            userEmail={userDoc?.email ?? null}
            userRole={role}
          />
        )}

        <ActiveFilterBadges
          filterControls={filterControls}
          statuses={viewMode === "my-tasks" ? myTasksStatuses : activeProjectStatuses}
          onSaveFilter={handleOpenSaveFilterDialog}
          activeFilterId={savedFiltersControl.activeFilterId}
        />

        {viewMode === "team" ? (
          <DashProjects
            filterControls={filterControls}
            onTaskCountsChange={handleTaskCountsChange}
            activeProjectId={activeProjectId}
            onActiveProjectIdChange={setActiveProjectId}
            projectModalState={projectModalState}
            onProjectModalStateChange={setProjectModalState}
            highlightedTaskId={highlightedTaskId}
            completionStatusIds={teamViewCompletionStatusIds}
            availableTags={availableTags}
            layoutMode={layoutMode}
            inReadOnlyMode={inReadOnlyMode}
            onTriggerReadOnlyModal={onTriggerReadOnlyModal}
          />
        ) : viewMode === "my-tasks" ? (
          <MyTasksView
            filterControls={filterControls}
            onTaskCountsChange={handleTaskCountsChange}
            highlightedTaskId={highlightedTaskId}
            statuses={myTasksStatuses}
            availableTags={availableTags}
            inReadOnlyMode={inReadOnlyMode}
            onTriggerReadOnlyModal={onTriggerReadOnlyModal}
            layoutMode={myTasksLayoutMode}
            projects={projects}
            members={members}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400">
            Workspace view coming soon
          </div>
        )}

          <ToastContainer />
        </div>
      </div>
    </ToastProvider>
  )
}
