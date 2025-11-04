// @ts-nocheck
import { useState, useRef, useEffect, useMemo } from "react"
import { doc, setDoc, serverTimestamp } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useWorkspace } from "~/hooks/useWorkspace"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useToast } from "~/hooks/useToast"

export default function WorkspaceGeneralSection() {
  const { userDoc } = useUser()
  const { workspace } = useWorkspace(userDoc?.activeWorkspaceId)
  const { members, loading: membersLoading } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { showToast } = useToast()

  // Find current user's role from members list
  const currentUserMember = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid),
    [members, userDoc?.uid]
  )

  const currentUserRole = currentUserMember?.role || null
  const isAdmin = currentUserRole === "owner" || currentUserRole === "admin"

  // Local state
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState("")
  const [saving, setSaving] = useState(false)

  const editNameRef = useRef<HTMLDivElement>(null)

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

  // Click outside to cancel edit - using click event instead of mousedown
  useEffect(() => {
    if (!editingName) return

    const handleClickOutside = (event: MouseEvent) => {
      if (editNameRef.current && !editNameRef.current.contains(event.target as Node)) {
        handleCancelEdit()
      }
    }

    // Use 'click' event instead of 'mousedown' to avoid timing issues with onClick
    setTimeout(() => {
      document.addEventListener("click", handleClickOutside)
    }, 0)

    return () => document.removeEventListener("click", handleClickOutside)
  }, [editingName])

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

  // ============================================================================
  // GUARDS
  // ============================================================================

  // Don't render without workspace
  if (!userDoc?.activeWorkspaceId) {
    return null
  }

  // Show loading state while checking permissions
  if (membersLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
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
    )
  }

  // CRITICAL: Only allow admins and owners to edit workspace name
  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-slate-100 text-slate-600">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <div className="mt-3 text-sm font-medium text-slate-900">Admin Access Required</div>
        <div className="text-xs text-slate-500">Only admins are allowed to manage workspace settings.</div>
      </div>
    )
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="grid gap-1">
        <label className="text-sm font-medium text-slate-700">Workspace Name</label>
        <div ref={editNameRef} className="flex items-center gap-2">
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
    </div>
  )
}
