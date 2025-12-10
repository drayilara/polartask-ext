import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { collection, query, where, getDocs } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useInvite } from "~/hooks/useInvite"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjects } from "~/hooks/useProjects"
import { useToast } from "~/hooks/useToast"

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type InviteType = "workspace" | "board"
type InviteRow = { email: string; role: "member" | "admin" }

type InviteMemberProps = {
  onClose?: () => void
  defaultBoardId?: string | null
}

export default function InviteMember({ onClose, defaultBoardId }: InviteMemberProps = {}) {
  const [invites, setInvites] = useState<InviteRow[]>([{ email: "", role: "member" }])
  const [inviteType, setInviteType] = useState<InviteType>("workspace")
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>(
    defaultBoardId ? [defaultBoardId] : []
  )
  // Map of email -> projectIds they have board-only access to in this workspace
  const [boardAccessMap, setBoardAccessMap] = useState<Map<string, string[]>>(new Map())

  const { sendInvites, loading, result } = useInvite()
  const { userDoc } = useUser()
  const { workspace: workspaceData } = useWorkspace(userDoc?.activeWorkspaceId)
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { projects } = useProjects(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  // Check if current user has permission to invite
  const currentUserMember = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid),
    [members, userDoc?.uid]
  )
  const currentUserRole = currentUserMember?.role || null
  const isAdmin = currentUserRole === "owner" || currentUserRole === "admin"

  // Get member emails for validation (for board invites - block existing workspace members)
  const memberEmailsSet = useMemo(() => {
    const emails = new Set<string>()
    members.forEach((m) => {
      if (m.email) emails.add(m.email.toLowerCase())
    })
    return emails
  }, [members])

  // Show permission error if not admin/owner
  useEffect(() => {
    if (members.length > 0 && !isAdmin) {
      showToast({
        type: "error",
        message: "Only workspace owners and admins can invite members",
        duration: 5000,
      })
      onClose?.()
    }
  }, [members, isAdmin, showToast, onClose])

  // Focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus()
  }, [])

  // Handle invite results
  useEffect(() => {
    if (result) {
      if (result.ok && result.failed === 0) {
        showToast({
          type: "success",
          message: `Successfully sent ${result.sent} invite${result.sent > 1 ? "s" : ""}`,
          duration: 5000,
        })
        onClose?.()
      } else if (result.failed > 0 && result.sent === 0) {
        const firstError = result.results.find(r => !r.ok)
        if (firstError) {
          showToast({
            type: "error",
            message: firstError.error || "Failed to send invite",
            duration: 5000,
          })
        }
        onClose?.()
      } else if (result.failed > 0 && result.sent > 0) {
        showToast({
          type: "info",
          message: `Sent ${result.sent} invite${result.sent > 1 ? "s" : ""}, but ${result.failed} failed.`,
          duration: 5000,
        })
        onClose?.()
      }
    }
  }, [result, showToast, onClose])

  // Check if an email is the current user's email (self-invite)
  const isSelfEmail = useCallback((email: string) => {
    if (!email || !userDoc?.email) return false
    return email.toLowerCase().trim() === userDoc.email.toLowerCase()
  }, [userDoc?.email])

  // Check if an email is an existing workspace member
  const isExistingMember = useCallback((email: string) => {
    return memberEmailsSet.has(email.toLowerCase().trim())
  }, [memberEmailsSet])

  // Check if an email is a duplicate within the current batch
  const isDuplicateInBatch = useCallback((email: string, currentIndex: number) => {
    if (!email) return false
    const normalizedEmail = email.toLowerCase().trim()
    return invites.some((inv, idx) =>
      idx !== currentIndex && inv.email.toLowerCase().trim() === normalizedEmail
    )
  }, [invites])

  // Check if an email has board-only access in this workspace
  const checkBoardAccess = useCallback(async (email: string): Promise<string[]> => {
    if (!email || !emailRegex.test(email) || !userDoc?.activeWorkspaceId) return []

    const normalizedEmail = email.toLowerCase().trim()
    const usersQuery = query(
      collection(db, "users"),
      where("email", "==", normalizedEmail)
    )
    const snap = await getDocs(usersQuery)

    if (snap.empty) return []

    const userData = snap.docs[0].data()
    const boardAccess = userData.boardOnlyAccess || []

    // Return projectIds this user has access to in current workspace
    return boardAccess
      .filter((b: { workspaceId: string; projectId: string }) => b.workspaceId === userDoc.activeWorkspaceId)
      .map((b: { workspaceId: string; projectId: string }) => b.projectId)
  }, [userDoc?.activeWorkspaceId])

  // Check if email has ANY board-only access in this workspace
  const hasAnyBoardAccess = useCallback((email: string) => {
    if (!email) return false
    const accessedIds = boardAccessMap.get(email.toLowerCase().trim()) || []
    return accessedIds.length > 0
  }, [boardAccessMap])

  // Debounced check for board-only access on email changes
  useEffect(() => {
    const timer = setTimeout(async () => {
      const newMap = new Map<string, string[]>()
      for (const inv of invites) {
        if (inv.email && emailRegex.test(inv.email)) {
          const accessedProjectIds = await checkBoardAccess(inv.email)
          if (accessedProjectIds.length > 0) {
            newMap.set(inv.email.toLowerCase().trim(), accessedProjectIds)
          }
        }
      }
      setBoardAccessMap(newMap)
    }, 500) // Debounce 500ms

    return () => clearTimeout(timer)
  }, [invites, checkBoardAccess])

  // Valid invites count (emails that pass all validation)
  const validInvites = useMemo(() => {
    const seen = new Set<string>()
    return invites.filter(inv => {
      const normalizedEmail = inv.email.toLowerCase().trim()
      // Must match email format
      if (!emailRegex.test(inv.email)) return false
      // Cannot invite yourself
      if (isSelfEmail(inv.email)) return false
      // Cannot invite existing workspace members
      if (memberEmailsSet.has(normalizedEmail)) return false
      // Cannot invite users with board-only access (manage via settings)
      if (hasAnyBoardAccess(inv.email)) return false
      // Skip duplicates (keep first occurrence)
      if (seen.has(normalizedEmail)) return false
      seen.add(normalizedEmail)
      return true
    })
  }, [invites, isSelfEmail, memberEmailsSet, hasAnyBoardAccess])

  const canSend = useMemo(() => {
    if (loading) return false
    if (validInvites.length === 0) return false
    if (inviteType === "board" && selectedBoardIds.length === 0) return false
    return true
  }, [loading, validInvites, inviteType, selectedBoardIds])

  const addInvite = () => {
    setInvites([...invites, { email: "", role: "member" }])
    // Focus the new input after render
    setTimeout(() => {
      inputRefs.current[invites.length]?.focus()
    }, 0)
  }

  const removeInvite = (index: number) => {
    if (invites.length > 1) {
      setInvites(invites.filter((_, i) => i !== index))
    }
  }

  const updateInvite = (index: number, field: keyof InviteRow, value: string) => {
    const updated = [...invites]
    updated[index] = { ...updated[index], [field]: value }
    setInvites(updated)
  }

  const toggleBoard = useCallback((projectId: string) => {
    setSelectedBoardIds((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId]
    )
  }, [])

  const handleSend = async () => {
    if (!canSend || !userDoc?.uid) return

    const inviterActiveProjectId = currentUserMember?.activeProjectId || userDoc.activeProjectId || null

    // Get project names for selected boards
    const selectedProjectNames = inviteType === "board"
      ? projects
          .filter((p) => selectedBoardIds.includes(p.id))
          .map((p) => p.name)
      : []

    // For board invites, force all roles to "member" (board-only users cannot be admins)
    const inviteItemsToSend = inviteType === "board"
      ? validInvites.map(item => ({ ...item, role: "member" as const }))
      : validInvites

    await sendInvites({
      workspaceId: userDoc.activeWorkspaceId!,
      workspaceName: workspaceData?.name ?? null,
      inviterName: userDoc.displayName ?? null,
      inviterEmail: userDoc.email ?? null,
      inviterUserId: userDoc.uid,
      activeProjectId: inviterActiveProjectId,
      inviteItems: inviteItemsToSend,
      inviteType,
      projectIds: inviteType === "board" ? selectedBoardIds : undefined,
      projectNames: inviteType === "board" ? selectedProjectNames : undefined,
    })
  }

  const handleInviteTypeChange = (type: InviteType) => {
    setInviteType(type)
    if (type === "workspace") {
      setSelectedBoardIds([])
    }
  }

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <UsersIcon />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Invite People</h2>
              <p className="text-sm text-slate-500">Collaborate with your team</p>
            </div>
          </div>
          <button
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Close"
            onClick={onClose}
          >
            <XIcon />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1">
        {/* Invite Type Toggle */}
        <div className="px-5 pt-4">
          <div className="flex gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => handleInviteTypeChange("workspace")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all duration-200 ${
                inviteType === "workspace"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UsersSmallIcon />
              Workspace
            </button>
            <button
              onClick={() => handleInviteTypeChange("board")}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all duration-200 ${
                inviteType === "board"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutIcon />
              Specific Board
            </button>
          </div>

          {/* Explanatory text for invite types */}
          <p className="mt-2 text-xs text-slate-500">
            {inviteType === "workspace"
              ? "Full access to all boards in this workspace"
              : "Access only to the selected board(s)"}
          </p>

          {/* Info note for board invites */}
          {inviteType === "board" && (
            <div className="mt-3 flex items-start gap-2 p-3 bg-blue-50 border border-blue-100 rounded-xl">
              <svg className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-xs text-blue-700">
                Board-only members are assigned the <span className="font-medium">Member</span> role. Admin privileges require full workspace access.
              </p>
            </div>
          )}

          {/* Board Selector (multi-select) - with smooth transition */}
          <div
            className={`overflow-hidden transition-all duration-200 ease-out ${
              inviteType === "board" ? "max-h-[200px] opacity-100 mt-4" : "max-h-0 opacity-0 mt-0"
            }`}
          >
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Select boards
            </label>
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-40 overflow-y-auto">
              {projects.length === 0 ? (
                <div className="p-3 text-sm text-slate-500 text-center">
                  No boards available
                </div>
              ) : (
                projects.map((project) => (
                  <button
                    key={project.id}
                    onClick={() => toggleBoard(project.id)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0"
                  >
                    <div
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                        selectedBoardIds.includes(project.id)
                          ? "bg-indigo-600 border-indigo-600"
                          : "border-slate-300"
                      }`}
                    >
                      {selectedBoardIds.includes(project.id) && (
                        <CheckIcon />
                      )}
                    </div>
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: project.color || "#6366f1" }}
                    />
                    <span className="text-sm text-slate-700">{project.name}</span>
                  </button>
                ))
              )}
            </div>
            {selectedBoardIds.length === 0 && inviteType === "board" && (
              <p className="mt-2 text-xs text-amber-600">
                Select at least one board to continue
              </p>
            )}
          </div>
        </div>

        {/* Email Inputs - Row based with per-email role */}
        <div className="px-5 py-4">
          <label className="block text-sm font-medium text-slate-700 mb-3">
            Email addresses
          </label>
          <div className="space-y-2">
            {invites.map((invite, index) => {
              const hasEmail = invite.email.length > 0
              const isValid = emailRegex.test(invite.email)
              const isSelf = isSelfEmail(invite.email)
              const isMember = isExistingMember(invite.email)
              const hasBoardAccess = hasAnyBoardAccess(invite.email)
              const isDuplicate = isDuplicateInBatch(invite.email, index)

              // Determine warning type (priority: self > member > boardAccess > duplicate > invalid)
              const warningType = hasEmail
                ? isSelf ? "self"
                : isMember ? "member"
                : hasBoardAccess ? "boardAccess"
                : isDuplicate ? "duplicate"
                : !isValid ? "invalid"
                : null
                : null

              const warningMessages: Record<string, string> = {
                self: "You cannot invite yourself",
                member: "Already a workspace member",
                boardAccess: inviteType === "workspace"
                  ? "Already has board access — promote in settings"
                  : "Already has board access — manage in settings",
                duplicate: "Duplicate email",
                invalid: "Invalid email format"
              }

              const hasWarning = warningType !== null

              return (
                <div key={index} className="space-y-1">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <MailIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        ref={(el) => (inputRefs.current[index] = el)}
                        type="email"
                        value={invite.email}
                        onChange={(e) => updateInvite(index, "email", e.target.value)}
                        placeholder="colleague@company.com"
                        disabled={loading}
                        className={`w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all disabled:opacity-50 ${
                          hasWarning
                            ? "border-rose-300 bg-rose-50"
                            : "border-slate-200"
                        }`}
                      />
                    </div>

                  {/* Role Selector - Disabled for board invites (board users can only be members) */}
                  <div className="relative">
                    <select
                      value={inviteType === "board" ? "member" : invite.role}
                      onChange={(e) => updateInvite(index, "role", e.target.value)}
                      disabled={loading || inviteType === "board"}
                      title={inviteType === "board" ? "Board-only users can only be members" : undefined}
                      className={`appearance-none pl-3 pr-8 py-2.5 border rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:opacity-50 ${
                        inviteType === "board" ? "cursor-not-allowed border-slate-100 bg-slate-50" : "cursor-pointer border-slate-200"
                      }`}
                    >
                      <option value="member">Member</option>
                      {inviteType !== "board" && <option value="admin">Admin</option>}
                    </select>
                    <CaretDownIcon className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>

                    {/* Remove Button */}
                    <button
                      onClick={() => removeInvite(index)}
                      disabled={invites.length === 1 || loading}
                      className={`p-2.5 rounded-xl transition-colors ${
                        invites.length === 1
                          ? "text-slate-300 cursor-not-allowed"
                          : "text-slate-400 hover:text-rose-500 hover:bg-rose-50"
                      }`}
                    >
                      <TrashIcon />
                    </button>
                  </div>

                  {/* Inline Warning Message */}
                  {hasWarning && warningType && (
                    <p className="text-xs text-rose-600 pl-10">
                      {warningMessages[warningType]}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          {/* Summary of skipped invites */}
          {(() => {
            const nonEmptyCount = invites.filter(inv => inv.email.trim().length > 0).length
            const skippedCount = nonEmptyCount - validInvites.length
            return skippedCount > 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                {skippedCount} email{skippedCount > 1 ? 's' : ''} will be skipped (see warnings above)
              </p>
            ) : null
          })()}

          {/* Add Another */}
          <button
            onClick={addInvite}
            disabled={loading}
            className="mt-3 flex items-center gap-2 text-sm text-indigo-600 font-medium hover:text-indigo-700 transition-colors disabled:opacity-50"
          >
            <PlusIcon />
            Add another
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {validInvites.length > 0
            ? `${validInvites.length} invite${validInvites.length > 1 ? "s" : ""} ready`
            : "Enter email addresses above"}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={!canSend}
            className={`px-5 py-2 text-sm font-medium rounded-lg transition-all flex items-center gap-2 ${
              !canSend
                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                : "bg-indigo-600 text-white hover:bg-indigo-700"
            }`}
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Sending...
              </>
            ) : (
              "Send Invites"
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ====== Icons ====== */
function UsersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function UsersSmallIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function LayoutIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="9" y1="21" x2="9" y2="9" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function XIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

function MailIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M22 7l-10 5L2 7" />
    </svg>
  )
}

function CaretDownIcon({ className = "" }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}
