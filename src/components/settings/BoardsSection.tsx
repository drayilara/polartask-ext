// @ts-nocheck
import { useState, useRef, useEffect, useMemo } from "react"
import { doc, updateDoc, serverTimestamp } from "firebase/firestore"
import { HexColorPicker } from "react-colorful"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useProjects } from "~/hooks/useProjects"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useProjectTags } from "~/hooks/useProjectTags"
import { useToast } from "~/hooks/useToast"
import {
  getOrCreateProjectTag,
  updateProjectTagColor,
  deleteProjectTag,
  renameProjectTag,
  deleteProject
} from "~/utils/db"
import { TAG_COLORS, createCustomColor } from "~/utils/tagColors"
import { Trash2, Pencil, Check, X, LayoutGrid } from "lucide-react"
import ConfirmDialog from "~/components/ConfirmDialog"

// react-colorful CSS styles (inlined for Shadow DOM compatibility)
const colorPickerStyles = `
.react-colorful {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 200px;
  height: 200px;
  user-select: none;
  cursor: default;
}

.react-colorful__saturation {
  position: relative;
  flex-grow: 1;
  border-color: transparent;
  border-bottom: 12px solid #000;
  border-radius: 8px 8px 0 0;
  background-image: linear-gradient(to top, #000, rgba(0, 0, 0, 0)),
    linear-gradient(to right, #fff, rgba(255, 255, 255, 0));
}

.react-colorful__pointer-fill,
.react-colorful__alpha-gradient {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  border-radius: inherit;
}

.react-colorful__pointer {
  position: absolute;
  z-index: 1;
  box-sizing: border-box;
  width: 28px;
  height: 28px;
  transform: translate(-50%, -50%);
  background-color: #fff;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.react-colorful__interactive {
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  border-radius: inherit;
  outline: none;
  touch-action: none;
}

.react-colorful__saturation-pointer {
  z-index: 3;
}

.react-colorful__hue,
.react-colorful__alpha {
  position: relative;
  height: 24px;
  border-radius: 0 0 8px 8px;
}

.react-colorful__hue {
  background: linear-gradient(
    to right,
    #f00 0%,
    #ff0 17%,
    #0f0 33%,
    #0ff 50%,
    #00f 67%,
    #f0f 83%,
    #f00 100%
  );
}

.react-colorful__last-control {
  border-radius: 0 0 8px 8px;
}

.react-colorful__alpha {
  background-color: #fff;
  background-image: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill-opacity=".05"><rect x="8" width="8" height="8"/><rect y="8" width="8" height="8"/></svg>');
}

.react-colorful__alpha-gradient {
  background: linear-gradient(to right, rgba(255, 255, 255, 0), currentColor);
}

.react-colorful__hue-pointer,
.react-colorful__alpha-pointer {
  z-index: 2;
  top: 50%;
  width: 28px;
  height: 28px;
}
`

type BoardsSectionProps = {
  boardId: string | null
  onBoardDeleted?: () => void
}

export default function BoardsSection({ boardId, onBoardDeleted }: BoardsSectionProps) {
  const { userDoc } = useUser()
  const { projects, loading: projectsLoading } = useProjects(userDoc?.activeWorkspaceId)
  const { members, loading: membersLoading } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const projectTags = useProjectTags(userDoc?.activeWorkspaceId, boardId)
  const { showToast } = useToast()

  // Get the current board
  const board = useMemo(
    () => projects.find((p) => p.id === boardId),
    [projects, boardId]
  )

  // Find current user's role from members list
  const currentUserMember = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid),
    [members, userDoc?.uid]
  )

  const currentUserRole = currentUserMember?.role || null
  const isAdmin = currentUserRole === "owner" || currentUserRole === "admin"

  // Board name editing state
  const [editingName, setEditingName] = useState(false)
  const [nameInput, setNameInput] = useState("")
  const [savingName, setSavingName] = useState(false)

  // Delete confirmation state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Tag management state
  const [newTagName, setNewTagName] = useState("")
  const [creatingTag, setCreatingTag] = useState(false)
  const [deletingTag, setDeletingTag] = useState<string | null>(null)
  const [editingTagColor, setEditingTagColor] = useState<string | null>(null)
  const [showCustomPicker, setShowCustomPicker] = useState(false)
  const [renamingTag, setRenamingTag] = useState<string | null>(null)
  const [renameInput, setRenameInput] = useState("")
  const [savingRename, setSavingRename] = useState(false)

  const editNameRef = useRef<HTMLDivElement>(null)

  // ============================================================================
  // BOARD NAME HANDLERS
  // ============================================================================

  const handleEditName = () => {
    setNameInput(board?.name || "")
    setEditingName(true)
  }

  const handleCancelEdit = () => {
    setEditingName(false)
    setNameInput("")
  }

  // Click outside to cancel edit
  useEffect(() => {
    if (!editingName) return

    const handleClickOutside = (event: MouseEvent) => {
      if (editNameRef.current && !editNameRef.current.contains(event.target as Node)) {
        handleCancelEdit()
      }
    }

    setTimeout(() => {
      document.addEventListener("click", handleClickOutside)
    }, 0)

    return () => document.removeEventListener("click", handleClickOutside)
  }, [editingName])

  const handleSaveName = async () => {
    const trimmed = nameInput.trim()
    if (!trimmed) {
      showToast({ type: "error", message: "Board name cannot be empty" })
      return
    }
    if (!userDoc?.activeWorkspaceId || !boardId) return

    setSavingName(true)
    try {
      const projectRef = doc(db, "workspaces", userDoc.activeWorkspaceId, "projects", boardId)
      await updateDoc(projectRef, {
        name: trimmed,
        updatedAt: serverTimestamp()
      })
      showToast({ type: "success", message: "Board name updated" })
      setEditingName(false)
    } catch (error) {
      console.error("Failed to update board name:", error)
      showToast({ type: "error", message: "Failed to update board name" })
    } finally {
      setSavingName(false)
    }
  }

  // ============================================================================
  // DELETE HANDLER
  // ============================================================================

  const handleDeleteBoard = async () => {
    if (!userDoc?.activeWorkspaceId || !boardId) return

    try {
      await deleteProject(db, userDoc.activeWorkspaceId, boardId)
      showToast({ type: "success", message: "Board deleted" })
      setShowDeleteConfirm(false)
      onBoardDeleted?.()
    } catch (error) {
      console.error("Failed to delete board:", error)
      showToast({ type: "error", message: "Failed to delete board" })
    }
  }

  // ============================================================================
  // TAG HANDLERS
  // ============================================================================

  const handleCreateTag = async () => {
    const trimmed = newTagName.trim().toLowerCase()
    if (!trimmed || !userDoc?.activeWorkspaceId || !boardId || !userDoc?.uid) return

    // Check if tag already exists
    if (projectTags.some((t) => t.name === trimmed)) {
      showToast({ type: "error", message: "Tag already exists" })
      return
    }

    setCreatingTag(true)
    try {
      await getOrCreateProjectTag(userDoc.activeWorkspaceId, boardId, trimmed, userDoc.uid)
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
    if (!userDoc?.activeWorkspaceId || !boardId || !userDoc?.uid) return

    try {
      await updateProjectTagColor(userDoc.activeWorkspaceId, boardId, tagName, colorKey, userDoc.uid)
    } catch (error) {
      console.error("Failed to update tag color:", error)
      showToast({ type: "error", message: "Failed to update tag color" })
    }
  }

  const handleCloseColorPicker = () => {
    setEditingTagColor(null)
    setShowCustomPicker(false)
  }

  const handleDeleteTag = async (tagName: string) => {
    if (!userDoc?.activeWorkspaceId || !boardId) return

    try {
      await deleteProjectTag(userDoc.activeWorkspaceId, boardId, tagName)
      showToast({ type: "success", message: `Tag "${tagName}" deleted from all tasks` })
      setDeletingTag(null)
    } catch (error) {
      console.error("Failed to delete tag:", error)
      showToast({ type: "error", message: "Failed to delete tag" })
    }
  }

  const handleStartRename = (tagName: string) => {
    setRenamingTag(tagName)
    setRenameInput(tagName)
    setEditingTagColor(null)
    setShowCustomPicker(false)
    setDeletingTag(null)
  }

  const handleCancelRename = () => {
    setRenamingTag(null)
    setRenameInput("")
  }

  const handleSaveRename = async (oldName: string) => {
    if (!userDoc?.activeWorkspaceId || !boardId) return

    const newName = renameInput.trim().toLowerCase()
    if (!newName) {
      showToast({ type: "error", message: "Tag name cannot be empty" })
      return
    }

    if (newName === oldName.toLowerCase()) {
      handleCancelRename()
      return
    }

    setSavingRename(true)
    try {
      await renameProjectTag(userDoc.activeWorkspaceId, boardId, oldName, newName)
      showToast({ type: "success", message: `Tag renamed to "${newName}"` })
      handleCancelRename()
    } catch (error: any) {
      console.error("Failed to rename tag:", error)
      showToast({ type: "error", message: error?.message || "Failed to rename tag" })
    } finally {
      setSavingRename(false)
    }
  }

  // ============================================================================
  // GUARDS
  // ============================================================================

  if (!userDoc?.activeWorkspaceId) {
    return null
  }

  // Loading state
  if (membersLoading || projectsLoading) {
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

  // Admin check
  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-slate-100 text-slate-600">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <div className="mt-3 text-sm font-medium text-slate-900">Admin Access Required</div>
        <div className="text-xs text-slate-500">Only admins are allowed to manage board settings.</div>
      </div>
    )
  }

  // No board selected
  if (!boardId || !board) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto grid place-items-center w-12 h-12 rounded-xl bg-slate-100 text-slate-600">
          <LayoutGrid className="w-6 h-6" />
        </div>
        <div className="mt-3 text-sm font-medium text-slate-900">Select a Board</div>
        <div className="text-xs text-slate-500">Choose a board from the sidebar to manage its settings.</div>
      </div>
    )
  }

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="space-y-6">
      {/* Board Name Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="grid gap-1">
          <label className="text-sm font-medium text-slate-700">Board Name</label>
          <div ref={editNameRef} className="flex items-center gap-2">
            {editingName ? (
              <>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Board name"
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
                  disabled={savingName || !nameInput.trim()}
                  className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-sm shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  style={{
                    transitionDuration: "var(--motion-d1)",
                    transitionTimingFunction: "var(--ease-standard)"
                  }}
                >
                  {savingName ? "Saving..." : "Save"}
                </button>
              </>
            ) : (
              <>
                <span className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-900">
                  {board.name.charAt(0).toUpperCase() + board.name.slice(1)}
                </span>
                <button
                  onClick={handleEditName}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors"
                  style={{
                    transitionDuration: "var(--motion-d1)",
                    transitionTimingFunction: "var(--ease-standard)"
                  }}
                  title="Edit board name"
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

      {/* Board Tags Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h4 className="text-sm font-semibold text-slate-900 mb-2">Board Tags</h4>
        <p className="text-xs text-slate-500 mb-3">
          Tags specific to this board. These tags are only available for tasks within this board.
        </p>
        <div className="flex items-start gap-2 mb-4 p-2 rounded-lg bg-slate-50 border border-slate-100">
          <svg className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
          </svg>
          <p className="text-[11px] text-slate-500">
            Click the colored dot to change a tag's color.
          </p>
        </div>

        {/* Create new tag */}
        <div className="flex items-center gap-2 mb-4">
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
        {projectTags.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
            <p className="text-sm text-slate-500">No tags for this board yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {projectTags.map((tag) => (
              <div
                key={tag.name}
                className="flex items-center gap-3 p-2 rounded-xl border border-slate-200 bg-white"
              >
                {/* Full styled tag preview */}
                <div className="relative">
                  <div
                    className="inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded-lg border transition-all duration-150"
                    style={{
                      backgroundColor: tag.color.bgHex,
                      color: tag.color.textHex,
                      borderColor: tag.color.borderHex
                    }}
                  >
                    {/* Color dot - clickable to change color */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (editingTagColor === tag.name) {
                          handleCloseColorPicker()
                        } else {
                          setEditingTagColor(tag.name)
                          setShowCustomPicker(false)
                        }
                      }}
                      className="w-3 h-3 rounded-full hover:scale-125 transition-transform cursor-pointer ring-1 ring-white shadow-sm"
                      style={{ backgroundColor: tag.color.hex }}
                      title="Click to change color"
                    />
                    <span className="text-xs font-medium">{tag.name}</span>
                  </div>

                  {/* Color picker dropdown */}
                  {editingTagColor === tag.name && (
                    <div
                      className="absolute top-full left-0 mt-1 p-3 bg-white rounded-xl shadow-lg border border-slate-200 z-50"
                      style={{ minWidth: '200px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <p className="text-xs font-semibold text-slate-600 mb-2">Choose color</p>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(4, 1fr)',
                          gap: '8px',
                          marginBottom: '12px'
                        }}
                      >
                        {TAG_COLORS.map((color) => (
                          <button
                            key={color.key}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleTagColorChange(tag.name, color.key)
                            }}
                            className={`w-7 h-7 rounded-full transition-transform duration-150 ${
                              tag.color.key === color.key
                                ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110'
                                : 'hover:scale-110'
                            }`}
                            style={{ backgroundColor: color.hex }}
                            title={color.name}
                          />
                        ))}
                      </div>
                      {/* Custom color picker toggle */}
                      <div className="pt-2 border-t border-slate-100">
                        {!showCustomPicker ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setShowCustomPicker(true)
                            }}
                            className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 w-full"
                          >
                            <span className="w-6 h-6 rounded border border-slate-200 bg-gradient-to-br from-red-400 via-green-400 to-blue-400" />
                            <span>Custom color...</span>
                          </button>
                        ) : (
                          <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                            {/* Inject react-colorful styles for Shadow DOM */}
                            <style>{colorPickerStyles}</style>
                            <HexColorPicker
                              color={tag.color.hex || '#6366f1'}
                              onChange={(newColor) => {
                                const customColor = createCustomColor(newColor)
                                handleTagColorChange(tag.name, customColor.key)
                              }}
                              style={{ width: '100%', height: '120px' }}
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setShowCustomPicker(false)
                              }}
                              className="mt-2 text-xs text-slate-500 hover:text-slate-700"
                            >
                              Back to presets
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Rename input or spacer */}
                {renamingTag === tag.name ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={renameInput}
                      onChange={(e) => setRenameInput(e.target.value)}
                      className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveRename(tag.name)
                        if (e.key === "Escape") handleCancelRename()
                      }}
                      maxLength={30}
                    />
                    <button
                      onClick={() => handleSaveRename(tag.name)}
                      disabled={savingRename || !renameInput.trim()}
                      className="p-1 text-emerald-600 hover:text-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Save"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      onClick={handleCancelRename}
                      className="p-1 text-slate-400 hover:text-slate-600"
                      title="Cancel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex-1" />
                )}

                {/* Action buttons - hide when renaming */}
                {renamingTag !== tag.name && (
                  <>
                    {/* Edit/Rename button */}
                    <button
                      onClick={() => handleStartRename(tag.name)}
                      className="p-1 text-slate-400 hover:text-indigo-500 transition-colors"
                      title="Rename tag"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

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
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger Zone - Delete Board */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6">
        <h4 className="text-sm font-semibold text-rose-900 mb-2">Danger Zone</h4>
        <p className="text-xs text-rose-700 mb-4">
          Deleting this board will permanently remove all tasks and tags associated with it.
          This action cannot be undone.
        </p>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="rounded-xl bg-rose-600 text-white px-4 py-2 text-sm font-medium shadow hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-400 transition-colors"
          style={{
            transitionDuration: "var(--motion-d1)",
            transitionTimingFunction: "var(--ease-standard)"
          }}
        >
          Delete Board
        </button>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteBoard}
        title="Delete board"
        entityName={board.name}
        description="All tasks in this board will also be deleted. This action can't be undone."
        confirmText="Delete"
        requireTyping={board.name}
      />
    </div>
  )
}
