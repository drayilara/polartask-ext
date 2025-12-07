// src/hooks/useTimezone.ts
// Hook to read user's timezone from flat memberships (single source of truth)
// Uses real-time listener to stay in sync when timezone is updated elsewhere

import { useState, useEffect } from "react"
import { doc, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"

/**
 * Subscribes to user's timezone from flat memberships collection.
 * Uses real-time listener so timezone updates are reflected immediately.
 * Falls back to browser-detected timezone if not set or fetch fails.
 *
 * @param userId - The user's UID
 * @param workspaceId - The active workspace ID
 * @returns The timezone string (e.g., "America/New_York")
 */
export function useTimezone(userId: string | undefined, workspaceId: string | undefined): string {
  const [timezone, setTimezone] = useState<string>(() =>
    Intl.DateTimeFormat().resolvedOptions().timeZone
  )

  useEffect(() => {
    if (!userId || !workspaceId) return

    const membershipRef = doc(db, "memberships", `${workspaceId}_${userId}`)

    // Subscribe to real-time updates so timezone changes are reflected immediately
    const unsubscribe = onSnapshot(
      membershipRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data()
          if (data.timezone) {
            setTimezone(data.timezone)
          }
          // If no timezone in membership, keep browser-detected default
        }
      },
      (error) => {
        console.error("[useTimezone] Snapshot error:", error)
        // Keep browser-detected default on error
      }
    )

    return () => unsubscribe()
  }, [userId, workspaceId])

  return timezone
}
