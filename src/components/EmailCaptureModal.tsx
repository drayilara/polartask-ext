// src/components/EmailCaptureModal.tsx
import { useState, useEffect } from "react"
import Modal from "./Modal"
import { useUser } from "~/hooks/useUser"
import { useWorkspaces } from "~/hooks/useWorkspaces"
import { useProjects } from "~/hooks/useProjects"
import { createTask } from "~/utils/db"
import { db } from "~/utils/firebase"
import { Timestamp } from "firebase/firestore"
import type { EmailData } from "~/utils/gmailParser"
import type { TaskPriority } from "~/utils/db"

interface EmailCaptureModalProps {
  email: EmailData | null
  open: boolean
  onClose: () => void
}

export default function EmailCaptureModal({ email, open, onClose }: EmailCaptureModalProps) {
  const { userDoc } = useUser()
  const { workspaces } = useWorkspaces(userDoc?.uid)

  const [taskTitle, setTaskTitle] = useState<string>("")
  const [userContext, setUserContext] = useState<string>("")
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>("")
  const [selectedProjectId, setSelectedProjectId] = useState<string>("")
  const [priority, setPriority] = useState<TaskPriority>("standard")
  const [isCreating, setIsCreating] = useState(false)

  // Fetch projects for selected workspace
  const { projects } = useProjects(selectedWorkspaceId || null)

  // Initialize with active workspace and email subject when modal opens
  useEffect(() => {
    if (open && userDoc?.activeWorkspaceId) {
      setSelectedWorkspaceId(userDoc.activeWorkspaceId)
    }
    if (open && email?.subject) {
      setTaskTitle(email.subject)
    }
  }, [open, userDoc, email])

  // Reset project selection when workspace changes
  useEffect(() => {
    setSelectedProjectId("")
  }, [selectedWorkspaceId])

  // Auto-select first project when projects load
  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id)
    }
  }, [projects])

  const handleCreate = async () => {
    if (!email || !selectedWorkspaceId || !selectedProjectId || !userDoc || !taskTitle.trim()) {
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
        assignees: [userDoc.uid], // Auto-assign to capturer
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

      // Reset state and close
      setTaskTitle("")
      setUserContext("")
      setSelectedProjectId("")
      setPriority("standard")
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
      onClose()
    }
  }

  return (
    <Modal open={open} onClose={handleClose} ariaLabel="Create task from email">
      <div className="flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-200">
          <h2 className="text-xl font-semibold text-slate-900">Create Task from Email</h2>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Email Preview */}
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 mt-0.5">
                <svg
                  className="w-5 h-5 text-slate-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-slate-900 truncate">{email?.subject}</div>
                <div className="text-xs text-slate-600 mt-1">
                  From: {email?.sender}
                  {email?.senderEmail && ` <${email.senderEmail}>`}
                </div>
                {email?.snippet && (
                  <div className="text-xs text-slate-500 mt-2 line-clamp-2">{email.snippet}</div>
                )}
              </div>
            </div>
          </div>

          {/* Task Title */}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              Task Title <span className="text-rose-600">*</span>
            </span>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Enter task title..."
              className="w-full mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </label>

          {/* Additional Context */}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              Additional Context <span className="text-slate-400">(optional)</span>
            </span>
            <textarea
              value={userContext}
              onChange={(e) => setUserContext(e.target.value)}
              placeholder="Add notes about why you're creating this task..."
              rows={3}
              className="w-full mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
            />
          </label>

          {/* Workspace Selector */}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              Workspace <span className="text-rose-600">*</span>
            </span>
            <select
              value={selectedWorkspaceId}
              onChange={(e) => setSelectedWorkspaceId(e.target.value)}
              className="w-full mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
              disabled={workspaces.length === 0}
            >
              <option value="">Select workspace...</option>
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </label>

          {/* Project Selector */}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">
              Project <span className="text-rose-600">*</span>
            </span>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="w-full mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50"
              disabled={!selectedWorkspaceId || projects.length === 0}
            >
              <option value="">Select project...</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
            {selectedWorkspaceId && projects.length === 0 && (
              <p className="text-xs text-slate-500 mt-1">
                No projects found in this workspace
              </p>
            )}
          </label>

          {/* Priority Selector */}
          <div>
            <span className="text-sm font-medium text-slate-700 block mb-2">Priority</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPriority("standard")}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  priority === "standard"
                    ? "bg-indigo-100 text-indigo-700 ring-2 ring-indigo-300"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => setPriority("priority")}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  priority === "priority"
                    ? "bg-amber-100 text-amber-700 ring-2 ring-amber-300"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Priority
              </button>
              <button
                type="button"
                onClick={() => setPriority("urgent")}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  priority === "urgent"
                    ? "bg-rose-100 text-rose-700 ring-2 ring-rose-300"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Urgent
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 flex gap-3 justify-end">
          <button
            onClick={handleClose}
            disabled={isCreating}
            className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!selectedWorkspaceId || !selectedProjectId || !taskTitle.trim() || isCreating}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isCreating ? "Creating..." : "Create Task"}
          </button>
        </div>
      </div>
    </Modal>
  )
}
