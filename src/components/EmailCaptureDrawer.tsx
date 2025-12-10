// src/components/EmailCaptureDrawer.tsx
import { useState, useEffect, useRef, useMemo } from "react"
import { Drawer } from "./Drawer"
import { useUser } from "~/hooks/useUser"
import { useWorkspaces } from "~/hooks/useWorkspaces"
import { useProjects } from "~/hooks/useProjects"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useCombinedMembers } from "~/hooks/useCombinedMembers"
import { useToast } from "~/hooks/useToast"
import { createTask } from "~/utils/db"
import { db } from "~/utils/firebase"
import { Timestamp, doc, getDoc } from "firebase/firestore"
import type { EmailData } from "~/utils/gmailParser"
import type { TaskPriority } from "~/utils/db"

interface EmailCaptureDrawerProps {
  email: EmailData | null
  open: boolean
  onClose: () => void
}

export default function EmailCaptureDrawer({ email, open, onClose }: EmailCaptureDrawerProps) {
  const { userDoc } = useUser()
  const { workspaces } = useWorkspaces(userDoc?.uid)
  const { showToast } = useToast()

  const [taskTitle, setTaskTitle] = useState<string>("")
  const [userContext, setUserContext] = useState<string>("")
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>("")
  const [selectedProjectId, setSelectedProjectId] = useState<string>("")
  const [priority, setPriority] = useState<TaskPriority>("standard")
  const [assignees, setAssignees] = useState<string[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [boardOnlyWorkspaceName, setBoardOnlyWorkspaceName] = useState<string | null>(null)

  // Dropdown visibility states
  const [showWorkspaceDropdown, setShowWorkspaceDropdown] = useState(false)
  const [showProjectDropdown, setShowProjectDropdown] = useState(false)
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false)

  // Ref for assignee dropdown container
  const assigneeContainerRef = useRef<HTMLDivElement>(null)

  // Fetch projects for selected workspace
  const { projects: allProjects } = useProjects(selectedWorkspaceId || null)

  // Filter projects for board-only members
  const projects = useMemo(() => {
    if (!allProjects || allProjects.length === 0) return []

    // Check if user is board-only for this workspace
    const boardAccess = userDoc?.boardOnlyAccess?.filter(
      (b: { workspaceId: string; projectId: string }) => b.workspaceId === selectedWorkspaceId
    )

    if (boardAccess && boardAccess.length > 0) {
      // Board-only user: filter to only accessible projects
      const accessibleProjectIds = new Set(boardAccess.map((b: { projectId: string }) => b.projectId))
      return allProjects.filter(p => accessibleProjectIds.has(p.id))
    }

    // Workspace member: show all projects
    return allProjects
  }, [allProjects, userDoc?.boardOnlyAccess, selectedWorkspaceId])

  // Fetch workspace members to get active project (for activeProjectId lookup)
  const { members: workspaceMembers } = useWorkspaceMembers(selectedWorkspaceId || null)
  // Fetch combined members (workspace + board-specific) for assignee list
  const { members } = useCombinedMembers(selectedWorkspaceId || null, selectedProjectId || null)

  // Initialize with active workspace, email subject, and auto-assign current user when drawer opens
  useEffect(() => {
    if (open && userDoc?.activeWorkspaceId) {
      setSelectedWorkspaceId(userDoc.activeWorkspaceId)
    }
    if (open && email?.subject) {
      setTaskTitle(email.subject)
    }
    // Auto-assign current user when modal opens
    if (open && userDoc?.uid && !assignees.includes(userDoc.uid)) {
      setAssignees([userDoc.uid])
    }
  }, [open, userDoc, email])

  // Fetch workspace name for board-only users (they don't have workspace in memberships)
  useEffect(() => {
    const fetchWorkspaceName = async () => {
      // If we have a selectedWorkspaceId but can't find it in workspaces, fetch directly
      if (selectedWorkspaceId && workspaces.length === 0) {
        try {
          const wsDoc = await getDoc(doc(db, "workspaces", selectedWorkspaceId))
          if (wsDoc.exists()) {
            setBoardOnlyWorkspaceName(wsDoc.data()?.name || "Unknown Workspace")
          }
        } catch (err) {
          console.error("Failed to fetch workspace name:", err)
        }
      } else {
        setBoardOnlyWorkspaceName(null)
      }
    }
    fetchWorkspaceName()
  }, [selectedWorkspaceId, workspaces.length])

  // Auto-select current user's active project, or first available project when workspace changes or projects load
  useEffect(() => {
    if (projects.length === 0) {
      setSelectedProjectId("")
      return
    }

    // Find current user's active project from workspace members
    const currentUserMember = workspaceMembers.find((m) => m.userId === userDoc?.uid)
    const activeProjectId = currentUserMember?.activeProjectId

    // If user has an active project and it exists in the projects list, select it
    if (activeProjectId && projects.some((p) => p.id === activeProjectId)) {
      setSelectedProjectId(activeProjectId)
    } else {
      // Otherwise, select the first available project
      setSelectedProjectId(projects[0].id)
    }
  }, [projects, workspaceMembers, userDoc?.uid, selectedWorkspaceId])

  // Helper to get display name for user
  const getUserDisplayName = (member: any) => {
    // Check if this is the current user
    if (member.userId === userDoc?.uid) {
      return "Me"
    }
    // Return full display name or email
    return member.displayName || member.email || "Unknown User"
  }

  // Toggle assignee selection
  const toggleAssignee = (userId: string) => {
    setAssignees((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    )
  }

  // Scroll to show assignee dropdown when it opens
  useEffect(() => {
    if (showAssigneeDropdown && assigneeContainerRef.current) {
      // Find the drawer's scrollable body element
      const drawerBody = assigneeContainerRef.current.closest('.overflow-y-auto')
      if (drawerBody) {
        // Get the position of the assignee container relative to the drawer body
        const containerRect = assigneeContainerRef.current.getBoundingClientRect()
        const drawerRect = drawerBody.getBoundingClientRect()

        // Calculate how much to scroll to show the dropdown (including space for the dropdown menu)
        const dropdownHeight = 280 // Approximate height of dropdown with members
        const scrollTarget = assigneeContainerRef.current.offsetTop - drawerBody.scrollTop
        const availableSpace = drawerRect.bottom - containerRect.bottom

        // If there's not enough space below, scroll down
        if (availableSpace < dropdownHeight) {
          drawerBody.scrollTo({
            top: scrollTarget + dropdownHeight - drawerRect.height + 100,
            behavior: 'smooth'
          })
        }
      }
    }
  }, [showAssigneeDropdown])

  const handleCreate = async () => {
    // Validate required fields
    if (!taskTitle.trim()) {
      showToast({
        type: "error",
        message: "Please enter a task title",
        duration: 3000
      })
      return
    }

    if (!selectedWorkspaceId) {
      showToast({
        type: "error",
        message: "Please select a workspace",
        duration: 3000
      })
      return
    }

    if (!selectedProjectId) {
      showToast({
        type: "error",
        message: "Please select a board to create this task",
        duration: 3000
      })
      return
    }

    if (!email || !userDoc) {
      showToast({
        type: "error",
        message: "Missing email data. Please try again.",
        duration: 3000
      })
      return
    }

    setIsCreating(true)
    try {
      // Build description: email metadata only (user context is stored separately in captureContext)
      const description = `From: ${email.sender}${email.senderEmail ? ` <${email.senderEmail}>` : ""}\n\n${email.snippet}`

      await createTask(db, {
        workspaceId: selectedWorkspaceId,
        projectId: selectedProjectId,
        userId: userDoc.uid,
        title: taskTitle.trim(),
        description,
        priority,
        status: "not_started",
        assignees, // Use selected assignees
        mailAttachments: [
          {
            id: crypto.randomUUID(),
            messageId: email.legacyThreadId,
            threadId: email.legacyThreadId,
            subject: email.subject,
            sender: email.senderEmail || email.sender,
            receivedAt: Timestamp.fromDate(email.receivedDate),
            gmailUrl: email.gmailUrl
          }
        ],
        capturedBy: userDoc.uid,
        capturedAt: Timestamp.now(),
        captureContext: userContext.trim() || undefined
      })

      console.log("[PolarTask] Task created successfully from email")

      // Show success toast
      showToast({
        type: "success",
        message: "Task created successfully from email",
        duration: 3000
      })

      // Reset state and close
      setTaskTitle("")
      setUserContext("")
      setSelectedProjectId("")
      setPriority("standard")
      setAssignees([])
      onClose()
    } catch (error) {
      console.error("[PolarTask] Failed to create task:", error)
      alert("Failed to create task. Please try again.")
    } finally {
      setIsCreating(false)
    }
  }

  const handleClose = () => {
    if (!isCreating) {
      setTaskTitle("")
      setUserContext("")
      setSelectedProjectId("")
      setPriority("standard")
      setAssignees([])
      setShowWorkspaceDropdown(false)
      setShowProjectDropdown(false)
      setShowAssigneeDropdown(false)
      onClose()
    }
  }

  // Get initials from name
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <Drawer
      isOpen={open}
      onClose={handleClose}
      title="Create Task from Email"
      onSubmit={handleCreate}
      submitLabel="Create Task"
      submitDisabled={!selectedWorkspaceId || !selectedProjectId || !taskTitle.trim()}
      isSubmitting={isCreating}
    >
      <div className="space-y-5">
        {/* Email Preview Card - Redesigned with gradient */}
        <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg p-4 border border-indigo-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center flex-shrink-0 text-white font-medium text-sm">
              {email?.sender ? getInitials(email.sender) : 'EM'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="font-medium text-slate-900">{email?.sender || 'Unknown Sender'}</span>
                {email?.senderEmail && (
                  <span className="text-sm text-slate-600">{email.senderEmail}</span>
                )}
              </div>
              <p className="text-sm font-medium text-slate-900 mb-2">{email?.subject}</p>
              {email?.snippet && (
                <p className="text-sm text-slate-700 line-clamp-2">{email.snippet}</p>
              )}
            </div>
          </div>
        </div>

        {/* Task Title */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Task Title
          </label>
          <input
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Enter task title..."
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-slate-900"
          />
        </div>

        {/* Additional Context */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Additional Context <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <textarea
            value={userContext}
            onChange={(e) => setUserContext(e.target.value)}
            placeholder="Add notes about why you're creating this task..."
            rows={3}
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-slate-900 resize-none"
          />
        </div>

        {/* Workspace & Project - 2 Column Grid */}
        <div className="grid grid-cols-2 gap-3">
          {/* Workspace Dropdown */}
          <div className="relative dropdown-container">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Workspace
            </label>
            <button
              type="button"
              onClick={() => {
                // Only allow click if more than 1 workspace
                if (workspaces.length > 1) {
                  setShowWorkspaceDropdown(!showWorkspaceDropdown)
                  setShowProjectDropdown(false)
                  setShowAssigneeDropdown(false)
                }
              }}
              disabled={workspaces.length <= 1}
              className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-left text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors flex items-center justify-between disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="truncate">
                {selectedWorkspaceId
                  ? workspaces.find(w => w.id === selectedWorkspaceId)?.name
                    || boardOnlyWorkspaceName
                    || 'Loading...'
                  : workspaces.length === 1
                    ? workspaces[0].name
                    : 'Select workspace...'}
              </span>
              {workspaces.length > 1 && (
                <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              )}
            </button>
            {showWorkspaceDropdown && workspaces.length > 1 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-10 overflow-hidden max-h-48 overflow-y-auto">
                {workspaces.map((workspace) => (
                  <button
                    key={workspace.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedWorkspaceId(workspace.id)
                      setShowWorkspaceDropdown(false)
                    }}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 transition-colors text-slate-900"
                  >
                    {workspace.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Project Dropdown */}
          <div className="relative dropdown-container">
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Board
            </label>
            <button
              type="button"
              onClick={() => {
                setShowProjectDropdown(!showProjectDropdown)
                setShowWorkspaceDropdown(false)
                setShowAssigneeDropdown(false)
              }}
              disabled={!selectedWorkspaceId || projects.length === 0}
              className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-lg text-left text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors flex items-center justify-between disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="truncate">
                {selectedProjectId
                  ? projects.find(p => p.id === selectedProjectId)?.name || 'Select board...'
                  : 'Select board...'}
              </span>
              <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {showProjectDropdown && projects.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-10 overflow-hidden max-h-48 overflow-y-auto">
                {projects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedProjectId(project.id)
                      setShowProjectDropdown(false)
                    }}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 transition-colors text-slate-900"
                  >
                    {project.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Priority Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Priority
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPriority("standard")}
              className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all ${
                priority === "standard"
                  ? "bg-indigo-100 text-indigo-700 border-2 border-indigo-400"
                  : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              onClick={() => setPriority("priority")}
              className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all ${
                priority === "priority"
                  ? "bg-amber-100 text-amber-700 border-2 border-amber-400"
                  : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              Priority
            </button>
            <button
              type="button"
              onClick={() => setPriority("urgent")}
              className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all ${
                priority === "urgent"
                  ? "bg-rose-100 text-rose-700 border-2 border-rose-400"
                  : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              Urgent
            </button>
          </div>
        </div>

        {/* Assign To - Dropdown */}
        {members.length > 1 && (
        <div ref={assigneeContainerRef} className="relative pb-2 dropdown-container">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Assign To
          </label>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              console.log('[EmailCapture] Assignee dropdown clicked')
              console.log('  - Current showAssigneeDropdown:', showAssigneeDropdown)
              console.log('  - selectedWorkspaceId:', selectedWorkspaceId)
              console.log('  - members.length:', members.length)
              setShowAssigneeDropdown(!showAssigneeDropdown)
              setShowWorkspaceDropdown(false)
              setShowProjectDropdown(false)
            }}
            disabled={!selectedWorkspaceId}
            className="w-full px-4 py-3 bg-white border border-slate-300 rounded-lg text-left hover:bg-slate-50 transition-colors flex items-center justify-between disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="flex items-center gap-2 flex-1">
              <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              {assignees.length === 0 ? (
                <span className="text-sm text-slate-900">Select team members</span>
              ) : (
                <div className="flex items-center gap-2 flex-1">
                  {/* Display avatars of selected assignees */}
                  <div className="flex -space-x-2">
                    {assignees.slice(0, 3).map((userId) => {
                      const member = members.find((m) => m.userId === userId)
                      if (!member) return null
                      return (
                        <div key={userId} className="relative">
                          {member.photoURL ? (
                            <img
                              src={member.photoURL}
                              alt={getUserDisplayName(member)}
                              className="w-6 h-6 rounded-full border-2 border-white object-cover ring-1 ring-slate-200"
                            />
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-indigo-500 text-white flex items-center justify-center text-[10px] font-medium border-2 border-white ring-1 ring-slate-200">
                              {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                      )
                    })}
                    {assignees.length > 3 && (
                      <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center text-[10px] font-medium border-2 border-white ring-1 ring-slate-200">
                        +{assignees.length - 3}
                      </div>
                    )}
                  </div>
                  <span className="text-sm text-slate-900">
                    {assignees.length} assigned
                  </span>
                </div>
              )}
            </div>
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showAssigneeDropdown && members.length > 0 && (
            <div
              className="absolute top-full left-0 right-0 mt-0.5 bg-white border border-slate-200 rounded-lg shadow-lg z-[10002] overflow-hidden max-h-64 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {members.map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => toggleAssignee(member.userId)}
                  className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors flex items-center gap-3"
                >
                  <div
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                      assignees.includes(member.userId)
                        ? "bg-indigo-600 border-indigo-600"
                        : "border-slate-300"
                    }`}
                  >
                    {assignees.includes(member.userId) && (
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>

                  {/* Avatar */}
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={getUserDisplayName(member)}
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center text-sm font-medium flex-shrink-0">
                      {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {getUserDisplayName(member)}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded flex-shrink-0 ${
                          member.role === "owner"
                            ? "bg-indigo-100 text-indigo-700"
                            : member.role === "admin"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {member.role === "owner" ? "Owner" : member.role === "admin" ? "Admin" : "Member"}
                      </span>
                      {member.isBoardOnly && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded font-medium flex-shrink-0">
                          Board only
                        </span>
                      )}
                    </div>
                    {member.email && (
                      <span className="text-xs text-slate-500 truncate block">{member.email}</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        )}
      </div>
    </Drawer>
  )
}
