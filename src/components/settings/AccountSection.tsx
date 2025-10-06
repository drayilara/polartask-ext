import { useState, useMemo } from "react"
import { doc, setDoc, serverTimestamp, deleteField } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useAuth } from "~/hooks/useAuth"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useImageUpload } from "~/hooks/useImageUpload"
import { useToast } from "~/hooks/useToast"
import ConfirmDialog from "../ConfirmDialog"

export default function AccountSection() {
  const { hardLogOut } = useAuth()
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
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-gray-900">Account</h3>

      <div className="flex items-start gap-6">
        {/* Profile Photo */}
        <div className="relative group">
          <div className="w-20 h-20 rounded-full overflow-hidden bg-gray-200">
            {displayPhoto ? (
              <img
                src={displayPhoto}
                alt={userDoc?.displayName || "Profile"}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-purple-500 text-white text-2xl font-medium">
                {(userDoc?.displayName || userDoc?.email || "U").charAt(0).toUpperCase()}
              </div>
            )}

            {/* Upload overlay */}
            {uploading ? (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <svg
                  className="animate-spin h-6 w-6 text-white"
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
              <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity">
                <span className="text-white text-xs font-medium">Change Photo</span>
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
              className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center shadow-lg"
              title="Remove custom photo"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Name and Email */}
        <div className="flex-1 min-w-0">
          {editingName ? (
            <div className="space-y-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Your name"
                maxLength={50}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveName()
                  if (e.key === "Escape") handleCancelEditName()
                }}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveName}
                  disabled={savingName || !newName.trim()}
                  className="px-3 py-1 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {savingName ? "Saving..." : "Save"}
                </button>
                <button
                  onClick={handleCancelEditName}
                  disabled={savingName}
                  className="px-3 py-1 text-sm rounded-lg border hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <h4 className="text-lg font-medium text-gray-900">
                {userDoc?.displayName || "No name set"}
              </h4>
              <button
                onClick={handleEditName}
                className="p-1 text-gray-400 hover:text-purple-600"
                title="Edit name"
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

          <p className="text-sm text-gray-600 mt-1">{userDoc?.email}</p>

          {/* Role Badge */}
          {currentUserRole && (
            <div className="mt-2">
              <span
                className={`inline-block px-2 py-1 text-xs font-medium rounded ${
                  currentUserRole === "owner"
                    ? "bg-purple-100 text-purple-700"
                    : currentUserRole === "admin"
                    ? "bg-blue-100 text-blue-700"
                    : "bg-gray-100 text-gray-700"
                }`}
              >
                {currentUserRole.charAt(0).toUpperCase() + currentUserRole.slice(1)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Logout Button */}
      <div className="pt-4 border-t">
        <button
          onClick={hardLogOut}
          className="px-4 py-2 rounded-lg border-2 border-red-600 text-red-600 hover:bg-red-50 font-medium"
        >
          Log Out
        </button>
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
    </div>
  )
}
