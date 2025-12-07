import { useState, useMemo, useRef, useEffect } from "react"
import { doc, setDoc, serverTimestamp, collection, query, where, getDocs, writeBatch, getDoc } from "firebase/firestore"
import { db } from "~/utils/firebase"
import { useUser } from "~/hooks/useUser"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import { useImageUpload } from "~/hooks/useImageUpload"
import { useToast } from "~/hooks/useToast"

// Get all IANA timezones
const getAllTimezones = (): string[] => {
  try {
    return Intl.supportedValuesOf('timeZone')
  } catch {
    // Fallback for older browsers
    return [
      'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
      'America/Anchorage', 'Pacific/Honolulu', 'Europe/London', 'Europe/Paris',
      'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata',
      'Australia/Sydney', 'Pacific/Auckland', 'UTC'
    ]
  }
}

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

  // Timezone state - read from flat memberships (single source of truth)
  const [currentTimezone, setCurrentTimezone] = useState<string | null>(null)
  const [editingTimezone, setEditingTimezone] = useState(false)
  const [timezoneSearch, setTimezoneSearch] = useState("")
  const [savingTimezone, setSavingTimezone] = useState(false)

  const editNameRef = useRef<HTMLDivElement>(null)
  const editTimezoneRef = useRef<HTMLDivElement>(null)
  const timezoneInputRef = useRef<HTMLInputElement>(null)

  const displayPhoto = userDoc?.customPhotoURL || userDoc?.photoURL

  const handleEditName = () => {
    setNewName(userDoc?.displayName || "")
    setEditingName(true)
  }

  const handleCancelEditName = () => {
    setEditingName(false)
    setNewName("")
  }

  // Click outside to cancel edit - using click event instead of mousedown
  useEffect(() => {
    if (!editingName) return

    const handleClickOutside = (event: MouseEvent) => {
      if (editNameRef.current && !editNameRef.current.contains(event.target as Node)) {
        handleCancelEditName()
      }
    }

    // Use 'click' event instead of 'mousedown' to avoid timing issues with onClick
    setTimeout(() => {
      document.addEventListener("click", handleClickOutside)
    }, 0)

    return () => document.removeEventListener("click", handleClickOutside)
  }, [editingName])

  // Click outside to cancel timezone edit
  useEffect(() => {
    if (!editingTimezone) return

    const handleClickOutside = (event: MouseEvent) => {
      if (editTimezoneRef.current && !editTimezoneRef.current.contains(event.target as Node)) {
        setEditingTimezone(false)
        setTimezoneSearch("")
      }
    }

    setTimeout(() => {
      document.addEventListener("click", handleClickOutside)
    }, 0)

    return () => document.removeEventListener("click", handleClickOutside)
  }, [editingTimezone])

  // Focus timezone input when editing
  useEffect(() => {
    if (editingTimezone && timezoneInputRef.current) {
      timezoneInputRef.current.focus()
    }
  }, [editingTimezone])

  // Fetch timezone from flat memberships on mount (single source of truth)
  useEffect(() => {
    if (!userDoc?.uid || !userDoc?.activeWorkspaceId) return

    const fetchTimezone = async () => {
      try {
        const membershipRef = doc(db, "memberships", `${userDoc.activeWorkspaceId}_${userDoc.uid}`)
        const membershipSnap = await getDoc(membershipRef)
        if (membershipSnap.exists()) {
          setCurrentTimezone(membershipSnap.data().timezone || null)
        }
      } catch (error) {
        console.error("[AccountSection] Failed to fetch timezone:", error)
      }
    }
    fetchTimezone()
  }, [userDoc?.uid, userDoc?.activeWorkspaceId])

  // Note: Auto-detect timezone migration is handled by useTimezoneSync hook
  // This component only handles user-initiated timezone changes

  // Filter timezones based on search
  const filteredTimezones = useMemo(() => {
    const allTimezones = getAllTimezones()
    if (!timezoneSearch.trim()) return allTimezones.slice(0, 50) // Show first 50 by default

    const query = timezoneSearch.toLowerCase()
    return allTimezones.filter(tz => tz.toLowerCase().includes(query)).slice(0, 50)
  }, [timezoneSearch])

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

  const handleSaveTimezone = async (timezone: string, silent = false) => {
    if (!userDoc?.uid) return

    setSavingTimezone(true)

    try {
      // Update ALL flat memberships for this user (single source of truth)
      const userMembershipsQuery = query(
        collection(db, "memberships"),
        where("userId", "==", userDoc.uid)
      )
      const membershipsSnap = await getDocs(userMembershipsQuery)

      const batch = writeBatch(db)
      membershipsSnap.docs.forEach(membershipDoc => {
        batch.update(membershipDoc.ref, { timezone })
      })
      await batch.commit()

      // Update local state to reflect the change immediately
      setCurrentTimezone(timezone)

      // NO LONGER update users/{uid} or workspaces/{wsId}/members/{uid}
      // Timezone is ONLY stored in flat memberships collection

      if (!silent) {
        showToast({
          type: "success",
          message: "Timezone updated"
        })
      }

      setEditingTimezone(false)
      setTimezoneSearch("")
    } catch (error) {
      console.error("Failed to update timezone:", error)
      if (!silent) {
        showToast({
          type: "error",
          message: "Failed to update timezone"
        })
      }
    } finally {
      setSavingTimezone(false)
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

        </div>

        {/* Name and Email */}
        <div className="flex-1 min-w-0">
          {editingName ? (
            <div ref={editNameRef} className="flex items-center gap-2">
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

      {/* Timezone Section */}
      <div className="mt-6 pt-6 border-t border-slate-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-sm font-medium text-slate-700">Timezone</span>
          </div>

          {editingTimezone ? (
            <div ref={editTimezoneRef} className="relative flex-1 ml-4 max-w-xs">
              <input
                ref={timezoneInputRef}
                type="text"
                value={timezoneSearch}
                onChange={(e) => setTimezoneSearch(e.target.value)}
                placeholder="Search timezone..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-400"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setEditingTimezone(false)
                    setTimezoneSearch("")
                  }
                }}
              />
              {/* Dropdown */}
              <div className="absolute z-10 mt-1 w-full max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                {filteredTimezones.length === 0 ? (
                  <div className="px-3 py-2 text-sm text-slate-500">No timezones found</div>
                ) : (
                  filteredTimezones.map((tz) => (
                    <button
                      key={tz}
                      type="button"
                      onClick={() => handleSaveTimezone(tz)}
                      disabled={savingTimezone}
                      className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 transition-colors disabled:opacity-50"
                      style={{
                        transitionDuration: "var(--motion-d1)",
                        transitionTimingFunction: "var(--ease-standard)"
                      }}
                    >
                      {tz}
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-600">
                {currentTimezone || "Detecting..."}
              </span>
              <button
                onClick={() => setEditingTimezone(true)}
                className="text-sm text-indigo-600 hover:text-indigo-500 font-medium transition-colors"
                style={{
                  transitionDuration: "var(--motion-d1)",
                  transitionTimingFunction: "var(--ease-standard)"
                }}
              >
                Change
              </button>
              {savingTimezone && (
                <svg
                  className="animate-spin h-4 w-4 text-indigo-600"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              )}
            </div>
          )}
        </div>
        <p className="mt-1 text-xs text-slate-500 ml-6">
          Used for sending task reminders at 8 AM your local time
        </p>
      </div>
    </>
  )
}
