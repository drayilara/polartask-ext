// @ts-nocheck
import { useState, useMemo } from "react"
import { deleteDoc, doc, collection, query, where, getDocs } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { usePendingInvites } from "~/hooks/usePendingInvites"
import { useToast } from "~/hooks/useToast"
import { removeMemberFromWorkspace, updateMemberRole } from "~/utils/db"
import { track } from "~/utils/analytics"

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

export default function PeopleManagementSection() {
  const { userDoc } = useUser()
  const { members, loading: membersLoading } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { invites } = usePendingInvites(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()

  // Local state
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
      <div className="flex items-center justify-center py-12">
        <svg
          className="animate-spin h-6 w-6 text-indigo-600"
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
    )
  }

  // CRITICAL: Only show to admins and owners
  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-slate-100 text-slate-600">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <div className="mt-3 text-sm font-medium text-slate-900">Admin Access Required</div>
        <div className="text-xs text-slate-500">Only workspace admins can manage members.</div>
      </div>
    )
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="space-y-6">
      {/* Members Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h4 className="text-sm font-semibold text-slate-900 mb-4">Members ({members.length})</h4>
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

      {/* Pending Invites Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h5 className="text-sm font-semibold text-slate-900 mb-4">Pending Invites ({invites.length})</h5>
        {invites.length === 0 ? (
          <div className="text-center py-8">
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
              <li key={invite.id} className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between">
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
  )
}
