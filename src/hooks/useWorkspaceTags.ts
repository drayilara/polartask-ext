// useWorkspaceTags.ts
import { useEffect, useState, useMemo } from "react"
import { collectionGroup, onSnapshot, query, where } from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { TaskDoc } from "~/utils/db"

/**
 * Hook to fetch all unique tags across all projects in a workspace.
 * Uses collectionGroup query to aggregate tags from all tasks in the workspace.
 * Returns a sorted array of unique tags that updates in real-time.
 */
export function useWorkspaceTags(workspaceId: string | null | undefined): string[] {
  const [tags, setTags] = useState<string[]>([])

  useEffect(() => {
    if (!workspaceId) {
      setTags([])
      return
    }

    // Query all tasks across all projects in workspace using collectionGroup
    const tasksRef = collectionGroup(db, "tasks")
    const q = query(
      tasksRef,
      where("workspaceId", "==", workspaceId),
      where("isArchived", "==", false)
    )

    const unsub = onSnapshot(q, (snapshot) => {
      const tagSet = new Set<string>()
      snapshot.docs.forEach((doc) => {
        const task = doc.data() as TaskDoc
        task.tags?.forEach((tag) => tagSet.add(tag))
      })

      // Create sorted array from tag set
      const newTags = Array.from(tagSet).sort()

      // Only update state if tags actually changed (compare by content, not reference)
      setTags((prevTags) => {
        const hasChanged = prevTags.length !== newTags.length ||
                          prevTags.some((tag, i) => tag !== newTags[i])
        return hasChanged ? newTags : prevTags
      })
    })

    return () => unsub()
  }, [workspaceId])

  // Memoize the returned array to ensure stable reference
  return useMemo(() => tags, [JSON.stringify(tags)])
}
