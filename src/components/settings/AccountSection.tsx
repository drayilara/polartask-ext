import { useState, useMemo } from "react"
import { doc, setDoc, serverTimestamp, deleteField } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useImageUpload } from "~/hooks/useImageUpload"
import { useToast } from "~/hooks/useToast"
import ConfirmDialog from "../ConfirmDialog"

export default function AccountSection() {
  const { userDoc } = useUser()
  const { members } = useWorkspaceMembers(userDoc?.activeWorkspaceId)
  const { upload, uploading } = useImageUpload()
  const { showToast } = useToast()

  // Get current user's role in the active workspace
  const currentUserRole = useMemo(
    () => members.find((m) => m.userId === userDoc?.uid)?.role,
    [members, userDoc?.uid]
  )

  const [editingName, setEditingName] = useState(false)
  const [newName, setNewName] = useState("")
  const [savingName, setSavingName] = useState(false)

  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false)
  const [removingPhoto, setRemovingPhoto] = useState(false)

  const displayPhoto = userDoc?.customPhotoURL || userDoc?.photoURL
  const hasCustomPhoto = !!userDoc?.customPhotoURL

  const handleEditName = () => {
    setNewName(userDoc?.displayName || "")
    setEditingName(true)
  }

  const handleCancelEditName = () => {
    setEditingName(false)
    setNewName("")
  }

  const handleSaveName = async () => {
    const trimmed = newName.trim()

    if (!trimmed) {
      showToast({
        type: "error",
        message: "Name cannot be empty"
      })
      return
    }

    if (!userDoc?.uid) return

    setSavingName(true)

    try {
      await setDoc(
        doc(db, "users", userDoc.uid),
        {
          displayName: trimmed,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )

      showToast({
        type: "success",
        message: "Name updated successfully"
      })

      setEditingName(false)
    } catch (error) {
      console.error("Failed to update name:", error)
      showToast({
        type: "error",
        message: "Failed to update name. Please try again."
      })
    } finally {
      setSavingName(false)
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !userDoc?.uid) return

    try {
      const downloadURL = await upload(file, `users/${userDoc.uid}/profile/avatar.jpg`)

      await setDoc(
        doc(db, "users", userDoc.uid),
        {
          customPhotoURL: downloadURL,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )

      showToast({
        type: "success",
        message: "Profile photo updated"
      })
    } catch (error: any) {
      showToast({
        type: "error",
        message: error.message || "Failed to upload photo"
      })
    }

    // Reset input
    e.target.value = ""
  }

  const handleRemovePhoto = async () => {
    if (!userDoc?.uid) return

    setRemovingPhoto(true)

    try {
      await setDoc(
        doc(db, "users", userDoc.uid),
        {
          customPhotoURL: deleteField(),
          updatedAt: serverTimestamp()
        },
        { merge: true }
      )

      showToast({
        type: "success",
        message: "Custom photo removed. Using Google photo."
      })

      setConfirmRemovePhoto(false)
    } catch (error) {
      console.error("Failed to remove photo:", error)
      showToast({
        type: "error",
        message: "Failed to remove photo. Please try again."
      })
    } finally {
      setRemovingPhoto(false)
    }
  }

  return (
    <>
      <h3 className="sr-only">Account</h3>
      <div className="flex items-center gap-3">
        {/* Profile Photo */}
        <div className="relative group flex-shrink-0">
          <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-100 ring-2 ring-slate-200">
            {displayPhoto ? (
              <img
                src={displayPhoto}
                alt={userDoc?.displayName || "Profile"}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-indigo-100 text-indigo-700 text-sm font-medium">
                {(userDoc?.displayName || userDoc?.email || "U").charAt(0).toUpperCase()}
              </div>
            )}

            {/* Upload overlay */}
            {uploading ? (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <svg
                  className="animate-spin h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              </div>
            ) : (
              <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity"
                style={{
                  transitionDuration: "var(--motion-d2)",
                  transitionTimingFunction: "var(--ease-standard)"
                }}
              >
                <span className="text-white text-[10px] font-medium">Change</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Remove custom photo button */}
          {hasCustomPhoto && !uploading && (
            <button
              onClick={() => setConfirmRemovePhoto(true)}
              className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-rose-500 hover:bg-rose-600 text-white rounded-full flex items-center justify-center shadow-lg transition-colors"
              style={{
                transitionDuration: "var(--motion-d1)",
                transitionTimingFunction: "var(--ease-standard)"
              }}
              title="Remove custom photo"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Name and Email */}
        <div className="flex-1 min-w-0">
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Your name"
                maxLength={50}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveName()
                  if (e.key === "Escape") handleCancelEditName()
                }}
              />
              <button
                onClick={handleSaveName}
                disabled={savingName || !newName.trim()}
                className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 text-sm shadow hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                style={{
                  transitionDuration: "var(--motion-d1)",
                  transitionTimingFunction: "var(--ease-standard)"
                }}
              >
                {savingName ? "Saving..." : "Save"}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {userDoc?.displayName || "No name set"}
              </p>
              <button
                onClick={handleEditName}
                className="p-1 rounded-md text-slate-500 hover:bg-slate-100 flex-shrink-0 transition-colors"
                style={{
                  transitionDuration: "var(--motion-d1)",
                  transitionTimingFunction: "var(--ease-standard)"
                }}
                title="Edit name"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM14.06 6.19l3.75 3.75"
                  />
                </svg>
              </button>
              {currentUserRole && (
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-violet-50 text-violet-700 ring-1 ring-violet-200 flex-shrink-0">
                  {currentUserRole.charAt(0).toUpperCase() + currentUserRole.slice(1)}
                </span>
              )}
            </div>
          )}

          <p className="text-xs text-slate-600 truncate">{userDoc?.email}</p>
        </div>
      </div>

      {/* Remove Photo Confirmation Dialog */}
      <ConfirmDialog
        open={confirmRemovePhoto}
        onClose={() => setConfirmRemovePhoto(false)}
        onConfirm={handleRemovePhoto}
        title="Remove custom photo?"
        description="Your Google profile photo will be used instead."
        confirmText={removingPhoto ? "Removing..." : "Remove Photo"}
        danger={true}
      />
    </>
  )
}
