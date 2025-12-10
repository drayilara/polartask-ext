// @ts-nocheck
import { useState, useMemo } from "react"
import { doc, setDoc, serverTimestamp, deleteDoc, collection, query, where, getDocs } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { usePendingInvites } from "~/hooks/usePendingInvites"
import { useWorkspaceTags } from "~/hooks/useWorkspaceTags"
import { useToast } from "~/hooks/useToast"
import { removeMemberFromWorkspace, updateMemberRole, getOrCreateWorkspaceTag, updateWorkspaceTagColor, deleteWorkspaceTag } from "~/utils/db"
import { track } from "~/utils/analytics"
import { TAG_COLORS } from "~/utils/tagColors"
import { Trash2 } from "lucide-react"

/* ---------- Custom Select Component ---------- */
type SelectProps = {
  value: string
  onChange: (value: string) => void
  children: React.ReactNode
  disabled?: boolean
  className?: string
}

function Select({ value, onChange, children, disabled = false, className = "" }: SelectProps) {
  return (
    <div className={`relative ${disabled ? "opacity-50 pointer-events-none" : ""} ${className}`}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="appearance-none rounded-xl border border-slate-300 bg-white pr-8 pl-3 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-400 hover:bg-slate-50 transition-colors"
        style={{
          transitionDuration: "var(--motion-d1)",
          transitionTimingFunction: "var(--ease-standard)"
        }}
      >
        {children}
      </select>
      <svg
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        strokeWidth={2}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  )
}

export default function WorkspaceSection() {
  const { userDoc } = useUser()
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)
  const { members, loading: membersLoading } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { invites } = usePendingInvites(userDoc?.activeWorkspaceId)
  const workspaceTags = useWorkspaceTags(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()

  // Local state
  const [isOpen, setIsOpen] = useState(true) // Control open state directly
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState("")
  const [saving, setSaving] = useState(false)

  // Tag management state
  const [newTagName, setNewTagName] = useState("")
  const [creatingTag, setCreatingTag] = useState(false)
  const [deletingTag, setDeletingTag] = useState<string | null>(null)
  const [editingTagColor, setEditingTagColor] = useState<string | null>(null)

  const [removingMember, setRemovingMember] = useState<{
    userId: string
    transferTo: string | null
    stats?: {
      assignedCount: number
      createdCount: number
    }
  } | null>(null)
  const [cancelingInvite, setCancelingInvite] = useState<string | null>(null)

  // Find current user's role from members list
  const currentUserMember = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid),
    [members, userDoc?.uid]
  )

  const currentUserRole = currentUserMember?.role || null
  const isAdmin = currentUserRole === "owner" || currentUserRole === "admin"
  const isOwner = currentUserRole === "owner"

  // ============================================================================
  // HANDLERS
  // ============================================================================

  const handleEditName = () => {
    setNameInput(workspace?.name || "")
    setEditingName(true)
  }

  const handleCancelEdit = () => {
    setEditingName(false)
    setNameInput("")
  }

  const handleSaveName = async () => {
    const trimmed = nameInput.trim()
    if (!trimmed) {
      showToast({ type: "error", message: "Workspace name cannot be empty" })
      return
    }
    if (!userDoc?.activeWorkspaceId) return

    setSaving(true)
    try {
      await setDoc(
        doc(db, "workspaces", userDoc.activeWorkspaceId),
        { name: trimmed, updatedAt: serverTimestamp() },
        { merge: true }
      )
      showToast({ type: "success", message: "Workspace name updated" })
      setEditingName(false)
    } catch (error) {
      console.error("Failed to update workspace name:", error)
      showToast({ type: "error", message: "Failed to update workspace name" })
    } finally {
      setSaving(false)
    }
  }

  const handleRoleChange = async (userId: string, newRole: "member" | "admin") => {
    if (!userDoc?.activeWorkspaceId) return

    try {
      await updateMemberRole(db, userDoc.activeWorkspaceId, userId, newRole)

      // Track role change
      track.memberRoleChanged(newRole, userDoc.activeWorkspaceId)

      showToast({
        type: "success",
        message: `Role changed to ${newRole.charAt(0).toUpperCase() + newRole.slice(1)}`
      })
    } catch (error) {
      console.error("Failed to change role:", error)
      showToast({ type: "error", message: "Failed to change role" })
    }
  }

  const handleRemoveClick = async (userId: string) => {
    if (!userDoc?.activeWorkspaceId) return

    // Set initial state with loading
    setRemovingMember({
      userId,
      transferTo: null,
      stats: undefined
    })

    try {
      let assignedCount = 0
      let createdCount = 0

      // Get all projects in workspace
      const projectsRef = collection(db, `workspaces/${userDoc.activeWorkspaceId}/projects`)
      const projectsSnapshot = await getDocs(projectsRef)

      // Loop through each project and query its tasks
      for (const projectDoc of projectsSnapshot.docs) {
        const projectId = projectDoc.id

        // Query assigned tasks in this project
        const assignedTasksQuery = query(
          collection(db, `workspaces/${userDoc.activeWorkspaceId}/projects/${projectId}/tasks`),
          where("assignees", "array-contains", userId)
        )
        const assignedTasksSnapshot = await getDocs(assignedTasksQuery)
        assignedCount += assignedTasksSnapshot.size

        // Query created tasks in this project
        const createdTasksQuery = query(
          collection(db, `workspaces/${userDoc.activeWorkspaceId}/projects/${projectId}/tasks`),
          where("createdBy", "==", userId)
        )
        const createdTasksSnapshot = await getDocs(createdTasksQuery)
        createdCount += createdTasksSnapshot.size
      }

      // Update state with stats
      setRemovingMember({
        userId,
        transferTo: null,
        stats: {
          assignedCount,
          createdCount
        }
      })
    } catch (error) {
      console.error("Failed to query tasks:", error)
      showToast({ type: "error", message: "Failed to load task information" })
      setRemovingMember(null)
    }
  }

  const handleConfirmRemoval = async () => {
    if (!removingMember || !userDoc?.activeWorkspaceId) return

    const member = members.find((m) => m.userId === removingMember.userId)
    const memberName = member?.displayName || member?.email || "member"

    try {
      await removeMemberFromWorkspace(
        db,
        userDoc.activeWorkspaceId,
        removingMember.userId,
        removingMember.transferTo
      )

      // Track member removal
      track.memberRemoved(userDoc.activeWorkspaceId)

      showToast({ type: "success", message: `${memberName} has been removed` })
      setRemovingMember(null)
    } catch (error) {
      console.error("Failed to remove member:", error)
      showToast({ type: "error", message: "Failed to remove member" })
    }
  }

  const handleCancelInvite = async (inviteId: string, email: string) => {
    try {
      await deleteDoc(doc(db, "invites", inviteId))

      // Track invite cancellation
      if (userDoc?.activeWorkspaceId) {
        track.inviteCanceled(inviteId, userDoc.activeWorkspaceId)
      }

      showToast({ type: "success", message: `Invite to ${email} cancelled` })
      setCancelingInvite(null)
    } catch (error) {
      console.error("Failed to cancel invite:", error)
      showToast({ type: "error", message: "Failed to cancel invite" })
    }
  }

  // ============================================================================
  // TAG HANDLERS
  // ============================================================================

  const handleCreateTag = async () => {
    const trimmed = newTagName.trim().toLowerCase()
    if (!trimmed || !userDoc?.activeWorkspaceId || !userDoc?.uid) return

    // Check if tag already exists
    if (workspaceTags.some((t) => t.name === trimmed)) {
      showToast({ type: "error", message: "Tag already exists" })
      return
    }

    setCreatingTag(true)
    try {
      await getOrCreateWorkspaceTag(userDoc.activeWorkspaceId, trimmed, userDoc.uid)
      showToast({ type: "success", message: `Tag "${trimmed}" created` })
      setNewTagName("")
    } catch (error) {
      console.error("Failed to create tag:", error)
      showToast({ type: "error", message: "Failed to create tag" })
    } finally {
      setCreatingTag(false)
    }
  }

  const handleTagColorChange = async (tagName: string, colorKey: string) => {
    if (!userDoc?.activeWorkspaceId) return

    try {
      await updateWorkspaceTagColor(userDoc.activeWorkspaceId, tagName, colorKey)
      setEditingTagColor(null)
    } catch (error) {
      console.error("Failed to update tag color:", error)
      showToast({ type: "error", message: "Failed to update tag color" })
    }
  }

  const handleDeleteTag = async (tagName: string) => {
    if (!userDoc?.activeWorkspaceId) return

    try {
      await deleteWorkspaceTag(userDoc.activeWorkspaceId, tagName)
      showToast({ type: "success", message: `Tag "${tagName}" deleted from all tasks` })
      setDeletingTag(null)
    } catch (error) {
      console.error("Failed to delete tag:", error)
      showToast({ type: "error", message: "Failed to delete tag" })
    }
  }

  // ============================================================================
  // HELPERS
  // ============================================================================

  const getRelativeTime = (timestamp: any): string => {
    if (!timestamp) return ""
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`
    if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`
    if (diffMins > 0) return `${diffMins} minute${diffMins > 1 ? "s" : ""} ago`
    return "Just now"
  }

  const getExpiresIn = (timestamp: any): string => {
    if (!timestamp) return ""
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp)
    const now = new Date()
    const diffMs = date.getTime() - now.getTime()
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

    if (diffDays <= 0) return "Expired"
    if (diffDays === 1) return "Expires in 1 day"
    return `Expires in ${diffDays} days`
  }

  // ============================================================================
  // GUARDS & LOADING
  // ============================================================================

  // Don't render without workspace
  if (!userDoc?.activeWorkspaceId) {
    return null
  }

  // Show loading state
  if (membersLoading) {
    return (
      <div className="border-b border-slate-200">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex justify-between items-center w-full px-4 py-3 text-left"
        >
          <span className="text-sm font-semibold text-slate-900">Workspace</span>
          <svg
            className={`w-4 h-4 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
            style={{
              transitionDuration: "var(--motion-d1)",
              transitionTimingFunction: "var(--ease-standard)"
            }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {isOpen && (
          <div className="px-4 pb-4">
            <div className="flex items-center justify-center py-4">
              <svg
                className="animate-spin h-5 w-5 text-indigo-600"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span className="ml-2 text-sm text-slate-600">Loading...</span>
            </div>
          </div>
        )}
      </div>
    )
  }

  // CRITICAL: Only show to admins and owners
  if (!isAdmin) {
    return null
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <>
      <div className="border-b border-slate-200">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex justify-between items-center w-full px-4 py-3 text-left"
        >
          <span className="text-sm font-semibold text-slate-900">Workspace</span>
          <svg
            className={`w-4 h-4 text-slate-500 transition-transform ${isOpen ? "rotate-180" : ""}`}
            style={{
              transitionDuration: "var(--motion-d1)",
              transitionTimingFunction: "var(--ease-standard)"
            }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {isOpen && (
          <div className="p-4">
              <div className="grid gap-3">
                {/* Workspace Name */}
                <div className="grid gap-1">
                  <label className="text-sm text-slate-700">Workspace Name</label>
                  <div className="flex items-center gap-2">
                    {editingName ? (
                      <>
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="Workspace name"
                          maxLength={60}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveName()
                            if (e.key === "Escape") handleCancelEdit()
                          }}
                        />
                        <button
                          onClick={handleSaveName}
                          disabled={saving || !nameInput.trim()}
                          className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-sm shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          style={{
                            transitionDuration: "var(--motion-d1)",
                            transitionTimingFunction: "var(--ease-standard)"
                          }}
                        >
                          {saving ? "Saving..." : "Save"}
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900">
                          {workspace?.name || "Untitled Workspace"}
                        </span>
                        <button
                          onClick={handleEditName}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
                          style={{
                            transitionDuration: "var(--motion-d1)",
                            transitionTimingFunction: "var(--ease-standard)"
                          }}
                          title="Edit workspace name"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM14.06 6.19l3.75 3.75"
                            />
                          </svg>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Members */}
                <div className="grid gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">Members ({members.length})</h4>
                  <div className="grid gap-2">
                    {members.map((member) => {
                      const isSelf = member.userId === userDoc?.uid
                      const isMemberOwner = member.role === "owner"
                      const canModify = isAdmin && !isSelf && !isMemberOwner

                      const isExpanded = removingMember?.userId === member.userId

                      return (
                        <div key={member.userId} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                          <div className="flex items-center gap-2 p-2.5">
                            {/* Avatar */}
                            {member.photoURL ? (
                              <img
                                src={member.photoURL}
                                alt={member.displayName || member.email || "User"}
                                className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-200"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[11px] font-medium ring-2 ring-slate-200">
                                {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                              </div>
                            )}

                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-slate-900 truncate">
                                {member.displayName || member.email}
                                {isSelf && (
                                  <span className="ml-1 text-[11px] px-1.5 py-0.5 rounded-full bg-slate-100 ring-1 ring-slate-200 text-slate-700">You</span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500 truncate">{member.email}</p>
                            </div>

                            {/* Role */}
                            <div className="flex items-center gap-2">
                              {member.role === "owner" && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] bg-violet-50 text-violet-700 ring-1 ring-violet-200">
                                  Owner
                                </span>
                              )}
                              {member.role === "admin" && canModify && (
                                <Select
                                  value={member.role}
                                  onChange={(value) => handleRoleChange(member.userId, value as "member" | "admin")}
                                >
                                  <option value="admin">Admin</option>
                                  <option value="member">Member</option>
                                </Select>
                              )}
                              {member.role === "admin" && !canModify && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200">
                                  Admin
                                </span>
                              )}
                              {member.role === "member" && canModify && (
                                <Select
                                  value={member.role}
                                  onChange={(value) => handleRoleChange(member.userId, value as "member" | "admin")}
                                >
                                  <option value="member">Member</option>
                                  <option value="admin">Admin</option>
                                </Select>
                              )}
                              {member.role === "member" && !canModify && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 ring-1 ring-slate-200">
                                  Member
                                </span>
                              )}

                              {/* Remove Button */}
                              {canModify && !isExpanded && (
                                <button
                                  onClick={() => handleRemoveClick(member.userId)}
                                  className="text-rose-600 hover:text-rose-700 text-sm transition-colors"
                                  style={{
                                    transitionDuration: "var(--motion-d1)",
                                    transitionTimingFunction: "var(--ease-standard)"
                                  }}
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>

                        {/* Expanded Removal Section */}
                        {isExpanded && (
                          <div className="px-3 pb-3 pt-0">
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                              {/* Loading stats */}
                              {!removingMember.stats && (
                                <div className="flex items-center gap-2 text-sm text-slate-700">
                                  <svg className="animate-spin h-4 w-4 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                  <span>Analyzing tasks...</span>
                                </div>
                              )}

                              {/* Show stats and transfer UI */}
                              {removingMember.stats && (
                                <>
                                  <h4 className="text-sm font-semibold text-slate-900 mb-2">Remove Member</h4>

                                  {/* Task stats */}
                                  {(removingMember.stats.assignedCount > 0 || removingMember.stats.createdCount > 0) && (
                                    <ul className="text-sm text-slate-700 space-y-1 mb-3">
                                      {removingMember.stats.assignedCount > 0 && (
                                        <li>• Will be unassigned from {removingMember.stats.assignedCount} task{removingMember.stats.assignedCount > 1 ? 's' : ''}</li>
                                      )}
                                      {removingMember.stats.createdCount > 0 && (
                                        <li>• Has created {removingMember.stats.createdCount} task{removingMember.stats.createdCount > 1 ? 's' : ''} (must transfer)</li>
                                      )}
                                    </ul>
                                  )}

                                  {/* No tasks message */}
                                  {removingMember.stats.assignedCount === 0 && removingMember.stats.createdCount === 0 && (
                                    <p className="text-sm text-slate-600 mb-3">This member has no assigned or created tasks.</p>
                                  )}

                                  {/* Transfer dropdown - only if has created tasks */}
                                  {removingMember.stats.createdCount > 0 && (
                                    <div className="mb-3">
                                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                                        Transfer {removingMember.stats.createdCount} created task{removingMember.stats.createdCount > 1 ? 's' : ''} to:
                                      </label>
                                      <Select
                                        value={removingMember.transferTo || ""}
                                        onChange={(value) =>
                                          setRemovingMember({
                                            ...removingMember,
                                            transferTo: value
                                          })
                                        }
                                        className="w-full"
                                      >
                                        <option value="">Select a member...</option>
                                        {members
                                          .filter((m) => m.userId !== member.userId)
                                          .map((m) => (
                                            <option key={m.userId} value={m.userId}>
                                              {m.userId === userDoc?.uid
                                                ? `You (${m.displayName || m.email})`
                                                : m.displayName || m.email}
                                            </option>
                                          ))}
                                      </Select>
                                    </div>
                                  )}

                                  {/* Action buttons */}
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => setRemovingMember(null)}
                                      className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors"
                                      style={{
                                        transitionDuration: "var(--motion-d1)",
                                        transitionTimingFunction: "var(--ease-standard)"
                                      }}
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      onClick={handleConfirmRemoval}
                                      disabled={removingMember.stats.createdCount > 0 && !removingMember.transferTo}
                                      className="rounded-xl border border-rose-200 text-rose-700 bg-rose-50 px-3 py-1.5 text-sm hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                      style={{
                                        transitionDuration: "var(--motion-d1)",
                                        transitionTimingFunction: "var(--ease-standard)"
                                      }}
                                    >
                                      Confirm Removal
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Workspace Tags */}
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-sm font-semibold text-slate-900 mb-2">Workspace Tags</h4>
                <p className="text-xs text-slate-500 mb-3">
                  These tags are available across all projects. Deleting a tag removes it from all tasks.
                </p>

                {/* Create new tag */}
                <div className="flex items-center gap-2 mb-3">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="New tag name..."
                    maxLength={30}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateTag()
                    }}
                  />
                  <button
                    onClick={handleCreateTag}
                    disabled={creatingTag || !newTagName.trim()}
                    className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-sm shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    style={{
                      transitionDuration: "var(--motion-d1)",
                      transitionTimingFunction: "var(--ease-standard)"
                    }}
                  >
                    {creatingTag ? "..." : "Add"}
                  </button>
                </div>

                {/* Tags list */}
                {workspaceTags.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                    <p className="text-sm text-slate-500">No workspace tags yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {workspaceTags.map((tag) => (
                      <div
                        key={tag.name}
                        className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-white"
                      >
                        {/* Color swatch */}
                        <div className="relative">
                          <button
                            onClick={() => setEditingTagColor(editingTagColor === tag.name ? null : tag.name)}
                            className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                            style={{ backgroundColor: tag.color.hex }}
                            title="Change color"
                          />
                          {/* Color picker dropdown */}
                          {editingTagColor === tag.name && (
                            <div className="absolute top-8 left-0 z-10 bg-white rounded-xl shadow-lg border border-slate-200 p-2 grid grid-cols-5 gap-1">
                              {TAG_COLORS.map((color) => (
                                <button
                                  key={color.key}
                                  onClick={() => handleTagColorChange(tag.name, color.key)}
                                  className="w-6 h-6 rounded-full border-2 border-white shadow-sm hover:scale-110 transition-transform"
                                  style={{ backgroundColor: color.hex }}
                                  title={color.name}
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Tag name */}
                        <span className="flex-1 text-sm text-slate-900">{tag.name}</span>

                        {/* Delete button */}
                        {deletingTag === tag.name ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500">Delete?</span>
                            <button
                              onClick={() => handleDeleteTag(tag.name)}
                              className="text-xs text-rose-600 hover:text-rose-700 font-medium"
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setDeletingTag(null)}
                              className="text-xs text-slate-500 hover:text-slate-600"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeletingTag(tag.name)}
                            className="p-1 text-slate-400 hover:text-rose-500 transition-colors"
                            title="Delete tag"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending Invites */}
              <div className="pt-4 border-t border-slate-200">
                  <h5 className="text-sm font-semibold text-slate-900 mb-1">Pending Invites ({invites.length})</h5>
                  {invites.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
                      <div className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.8"/>
                          <path d="M4 7l8 6 8-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                      <div className="mt-3 text-sm font-medium text-slate-900">No pending invites</div>
                      <div className="text-xs text-slate-500">Invites you send will appear here.</div>
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {invites.map((invite) => (
                        <li key={invite.id} className="rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-between">
                          <div className="min-w-0">
                            <p className="text-sm text-slate-900 truncate">
                              {invite.email}{" "}
                              <span className="ml-1 text-xs text-slate-500">{invite.role.charAt(0).toUpperCase() + invite.role.slice(1)}</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              Invited {getRelativeTime(invite.createdAt)} • {getExpiresIn(invite.expiresAt)}
                            </p>
                          </div>
                          {cancelingInvite === invite.id ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-slate-700">Sure?</span>
                              <button
                                onClick={() => handleCancelInvite(invite.id, invite.email)}
                                className="text-sm text-rose-600 hover:text-rose-700 transition-colors"
                                style={{
                                  transitionDuration: "var(--motion-d1)",
                                  transitionTimingFunction: "var(--ease-standard)"
                                }}
                              >
                                Yes
                              </button>
                              <button
                                onClick={() => setCancelingInvite(null)}
                                className="text-sm text-slate-600 hover:text-slate-700 transition-colors"
                                style={{
                                  transitionDuration: "var(--motion-d1)",
                                  transitionTimingFunction: "var(--ease-standard)"
                                }}
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setCancelingInvite(invite.id)}
                              className="text-rose-600 hover:text-rose-700 text-sm transition-colors"
                              style={{
                                transitionDuration: "var(--motion-d1)",
                                transitionTimingFunction: "var(--ease-standard)"
                              }}
                            >
                              Cancel
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
