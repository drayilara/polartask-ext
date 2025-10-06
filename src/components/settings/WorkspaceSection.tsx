// @ts-nocheck
import { useState, useMemo } from "react"
import { Disclosure } from "@headlessui/react"
import { doc, setDoc, serverTimestamp, deleteDoc, collection, query, where, getDocs } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { usePendingInvites } from "~/hooks/usePendingInvites"
import { useToast } from "~/hooks/useToast"
import { removeMemberFromWorkspace, updateMemberRole } from "~/utils/db"

export default function WorkspaceSection() {
  const { userDoc } = useUser()
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)
  const { members, loading: membersLoading } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { invites } = usePendingInvites(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()

  // Local state
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState("")
  const [saving, setSaving] = useState(false)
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
        doc(db, `workspaces/${userDoc.activeWorkspaceId}`),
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
      showToast({ type: "success", message: `Invite to ${email} cancelled` })
      setCancelingInvite(null)
    } catch (error) {
      console.error("Failed to cancel invite:", error)
      showToast({ type: "error", message: "Failed to cancel invite" })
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
      <Disclosure>
        {({ open }) => (
          <div className="border border-gray-200 rounded-lg">
            <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
              <span className="text-sm font-medium text-gray-700">Workspace</span>
              <svg
                className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </Disclosure.Button>
            <Disclosure.Panel className="px-4 pb-4">
              <div className="flex items-center justify-center py-4">
                <svg
                  className="animate-spin h-5 w-5 text-purple-600"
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
                <span className="ml-2 text-sm text-gray-600">Loading...</span>
              </div>
            </Disclosure.Panel>
          </div>
        )}
      </Disclosure>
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
      <Disclosure defaultOpen>
        {({ open }) => (
          <div className="border border-gray-200 rounded-lg">
            <Disclosure.Button className="flex justify-between items-center w-full px-4 py-3 text-left hover:bg-gray-50">
              <span className="text-sm font-medium text-gray-700">Workspace</span>
              <svg
                className={`w-5 h-5 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </Disclosure.Button>

            <Disclosure.Panel className="px-4 pb-4 space-y-6">
              {/* Workspace Name */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">Workspace Name</label>
                {editingName ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Workspace name"
                      maxLength={60}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveName()
                        if (e.key === "Escape") handleCancelEdit()
                      }}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveName}
                        disabled={saving || !nameInput.trim()}
                        className="px-3 py-1 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        {saving ? "Saving..." : "Save"}
                      </button>
                      <button
                        onClick={handleCancelEdit}
                        disabled={saving}
                        className="px-3 py-1 text-sm rounded-lg border hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-base font-medium">{workspace?.name || "Untitled Workspace"}</span>
                    <button
                      onClick={handleEditName}
                      className="p-1 text-gray-400 hover:text-purple-600"
                      title="Edit workspace name"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* Members List */}
              <div>
                <h4 className="text-xs font-medium text-gray-600 mb-3">Members ({members.length})</h4>
                <div className="space-y-2">
                  {members.map((member) => {
                    const isSelf = member.userId === userDoc?.uid
                    const isMemberOwner = member.role === "owner"
                    const canModify = isAdmin && !isSelf && !isMemberOwner

                    const isExpanded = removingMember?.userId === member.userId

                    return (
                      <div key={member.userId} className="border border-gray-200 rounded-lg">
                        <div className="flex items-center gap-3 p-3 hover:bg-gray-50">
                          {/* Avatar */}
                          {member.photoURL ? (
                            <img
                              src={member.photoURL}
                              alt={member.displayName || member.email || "User"}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-purple-500 text-white flex items-center justify-center text-sm font-medium">
                              {(member.displayName || member.email || "U").charAt(0).toUpperCase()}
                            </div>
                          )}

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-gray-900 truncate">
                                {member.displayName || member.email}
                              </span>
                              {isSelf && (
                                <span className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded">You</span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600 truncate">{member.email}</p>
                          </div>

                          {/* Role */}
                          <div>
                            {member.role === "owner" && (
                              <span className="inline-block px-2 py-1 text-xs font-medium bg-purple-100 text-purple-700 rounded">
                                Owner
                              </span>
                            )}
                            {member.role === "admin" && canModify && (
                              <select
                                value={member.role}
                                onChange={(e) => handleRoleChange(member.userId, e.target.value as "member" | "admin")}
                                className="text-xs px-2 py-1 border border-blue-300 bg-blue-50 text-blue-700 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value="admin">Admin</option>
                                <option value="member">Member</option>
                              </select>
                            )}
                            {member.role === "admin" && !canModify && (
                              <span className="inline-block px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded">
                                Admin
                              </span>
                            )}
                            {member.role === "member" && canModify && (
                              <select
                                value={member.role}
                                onChange={(e) => handleRoleChange(member.userId, e.target.value as "member" | "admin")}
                                className="text-xs px-2 py-1 border border-gray-300 bg-gray-50 text-gray-700 rounded focus:outline-none focus:ring-2 focus:ring-purple-500"
                              >
                                <option value="member">Member</option>
                                <option value="admin">Admin</option>
                              </select>
                            )}
                            {member.role === "member" && !canModify && (
                              <span className="inline-block px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded">
                                Member
                              </span>
                            )}
                          </div>

                          {/* Remove Button */}
                          {canModify && !isExpanded && (
                            <button
                              onClick={() => handleRemoveClick(member.userId)}
                              className="text-red-600 hover:text-red-700 text-sm font-medium"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        {/* Expanded Removal Section */}
                        {isExpanded && (
                          <div className="px-3 pb-3 pt-0">
                            <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                              {/* Loading stats */}
                              {!removingMember.stats && (
                                <div className="flex items-center gap-2 text-sm text-gray-700">
                                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                  <span>Analyzing tasks...</span>
                                </div>
                              )}

                              {/* Show stats and transfer UI */}
                              {removingMember.stats && (
                                <>
                                  <h4 className="font-medium text-gray-900 mb-2">Remove Member</h4>

                                  {/* Task stats */}
                                  {(removingMember.stats.assignedCount > 0 || removingMember.stats.createdCount > 0) && (
                                    <ul className="text-sm text-gray-700 space-y-1 mb-3">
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
                                    <p className="text-sm text-gray-600 mb-3">This member has no assigned or created tasks.</p>
                                  )}

                                  {/* Transfer dropdown - only if has created tasks */}
                                  {removingMember.stats.createdCount > 0 && (
                                    <div className="mb-3">
                                      <label className="block text-sm font-medium text-gray-700 mb-1">
                                        Transfer {removingMember.stats.createdCount} created task{removingMember.stats.createdCount > 1 ? 's' : ''} to:
                                      </label>
                                      <select
                                        value={removingMember.transferTo || ""}
                                        onChange={(e) =>
                                          setRemovingMember({
                                            ...removingMember,
                                            transferTo: e.target.value
                                          })
                                        }
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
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
                                      </select>
                                    </div>
                                  )}

                                  {/* Action buttons */}
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => setRemovingMember(null)}
                                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      onClick={handleConfirmRemoval}
                                      disabled={removingMember.stats.createdCount > 0 && !removingMember.transferTo}
                                      className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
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

              {/* Pending Invites */}
              {invites.length > 0 ? (
                <div>
                  <h4 className="text-xs font-medium text-gray-600 mb-3">Pending Invites ({invites.length})</h4>
                  <div className="space-y-2">
                    {invites.map((invite) => (
                      <div
                        key={invite.id}
                        className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">{invite.email}</span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded ${
                                invite.role === "admin" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-700"
                              }`}
                            >
                              {invite.role.charAt(0).toUpperCase() + invite.role.slice(1)}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            Invited {getRelativeTime(invite.createdAt)} • {getExpiresIn(invite.expiresAt)}
                          </p>
                        </div>

                        {cancelingInvite === invite.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-700">Sure?</span>
                            <button
                              onClick={() => handleCancelInvite(invite.id, invite.email)}
                              className="text-sm text-red-600 hover:text-red-700 font-medium"
                            >
                              Yes
                            </button>
                            <button
                              onClick={() => setCancelingInvite(null)}
                              className="text-sm text-gray-600 hover:text-gray-700"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setCancelingInvite(invite.id)}
                            className="text-red-600 hover:text-red-700 text-sm font-medium"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500 text-sm">
                  <svg
                    className="w-10 h-10 mx-auto mb-2 text-gray-400"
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
                  <p>No pending invites</p>
                </div>
              )}
            </Disclosure.Panel>
          </div>
        )}
      </Disclosure>
    </>
  )
}
