// src/hooks/useTimezoneSync.ts
// Lazy migration hook: Auto-detect timezone and update memberships if missing
// This ensures all users have timezone set in their flat membership records

import { useEffect, useRef } from "react"
import { collection, query, where, getDocs, writeBatch } from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { UserDoc } from "./useUser"

/**
 * Lazy migration hook for timezone in memberships collection
 *
 * When user loads the app:
 * 1. Query all their flat memberships
 * 2. Check if any are missing the `timezone` field
 * 3. If missing, auto-detect via Intl API and batch update
 *
 * This ensures timezone is always available for the cron job to query.
 */
export function useTimezoneSync(userDoc: UserDoc | null) {
  const hasSynced = useRef(false)

  useEffect(() => {
    // Only run once per session
    if (hasSynced.current) return
    if (!userDoc?.uid) return

    const syncTimezone = async () => {
      try {
        const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone

        // Get all user's memberships
        const membershipsQuery = query(
          collection(db, "memberships"),
          where("userId", "==", userDoc.uid)
        )
        const snap = await getDocs(membershipsQuery)

        // Find memberships without timezone
        const needsUpdate = snap.docs.filter(doc => !doc.data().timezone)

        if (needsUpdate.length > 0) {
          const batch = writeBatch(db)
          needsUpdate.forEach(doc => {
            batch.update(doc.ref, { timezone: detectedTimezone })
          })
          await batch.commit()
          console.log(`[TimezoneSync] Updated ${needsUpdate.length} memberships with timezone: ${detectedTimezone}`)
        } else if (snap.docs.length > 0) {
          console.log(`[TimezoneSync] All ${snap.docs.length} memberships already have timezone set`)
        }

        hasSynced.current = true
      } catch (error) {
        console.error("[TimezoneSync] Failed to sync timezone:", error)
        // Non-blocking - don't throw, user can still use the app
      }
    }

    syncTimezone()
  }, [userDoc?.uid])
}
