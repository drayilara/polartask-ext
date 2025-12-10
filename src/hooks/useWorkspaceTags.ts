// useWorkspaceTags.ts
import { useEffect, useState, useMemo } from "react"
import { collection, onSnapshot } from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { WorkspaceTagDoc, TagWithColor } from "~/types/tags"
import { getTagColorByKey } from "~/utils/tagColors"

/**
 * Hook to fetch all workspace tags from the workspace tag registry.
 * Only returns tags that are actually registered in the workspace.
 * Returns tags sorted alphabetically with real-time updates.
 */
export function useWorkspaceTags(workspaceId: string | null | undefined): TagWithColor[] {
  const [registeredTags, setRegisteredTags] = useState<WorkspaceTagDoc[]>([])

  // Listen to the workspace tag registry
  useEffect(() => {
    if (!workspaceId) {
      setRegisteredTags([])
      return
    }

    const tagsRef = collection(db, "workspaces", workspaceId, "tags")
    const unsub = onSnapshot(tagsRef, (snapshot) => {
      const tags = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as WorkspaceTagDoc[]
      setRegisteredTags(tags)
    })

    return () => unsub()
  }, [workspaceId])

  // Return only registered workspace tags (from the workspace tag registry)
  return useMemo(() => {
    return registeredTags
      .map(tag => ({
        name: tag.name,
        color: getTagColorByKey(tag.colorKey),
        scope: "workspace" as const
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [registeredTags])
}

/**
 * Legacy hook - returns just tag names as strings for backwards compatibility
 */
export function useWorkspaceTagNames(workspaceId: string | null | undefined): string[] {
  const tags = useWorkspaceTags(workspaceId)
  return useMemo(() => tags.map(t => t.name), [tags])
}
