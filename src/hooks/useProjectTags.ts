// useProjectTags.ts
import { useEffect, useState, useMemo } from "react"
import { collection, onSnapshot, query, where } from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { TaskDoc } from "~/utils/db"
import type { ProjectTagDoc, TagWithColor } from "~/types/tags"
import { getTagColorByKey, getTagColorByHash } from "~/utils/tagColors"

/**
 * Hook to fetch all project-scoped tags with their colors.
 * Falls back to hash-based colors for tags not in the registry.
 * Returns tags sorted alphabetically with real-time updates.
 */
export function useProjectTags(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined
): TagWithColor[] {
  const [registeredTags, setRegisteredTags] = useState<ProjectTagDoc[]>([])
  const [usedTagNames, setUsedTagNames] = useState<Set<string>>(new Set())

  // Listen to the project tag registry
  useEffect(() => {
    if (!workspaceId || !projectId) {
      setRegisteredTags([])
      return
    }

    const tagsRef = collection(
      db,
      "workspaces",
      workspaceId,
      "projects",
      projectId,
      "tags"
    )
    const unsub = onSnapshot(tagsRef, (snapshot) => {
      const tags = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      })) as ProjectTagDoc[]
      setRegisteredTags(tags)
    })

    return () => unsub()
  }, [workspaceId, projectId])

  // Listen to project tasks to know which tags are actually in use
  useEffect(() => {
    if (!workspaceId || !projectId) {
      setUsedTagNames(new Set())
      return
    }

    const tasksRef = collection(
      db,
      "workspaces",
      workspaceId,
      "projects",
      projectId,
      "tasks"
    )
    const q = query(tasksRef, where("isArchived", "==", false))

    const unsub = onSnapshot(q, (snapshot) => {
      const tagSet = new Set<string>()
      snapshot.docs.forEach((doc) => {
        const task = doc.data() as TaskDoc
        task.tags?.forEach((tag) => tagSet.add(tag.toLowerCase().trim()))
      })
      setUsedTagNames(tagSet)
    })

    return () => unsub()
  }, [workspaceId, projectId])

  // Combine registered tags with used tag names, resolving colors
  return useMemo(() => {
    const tagMap = new Map<string, TagWithColor>()

    // Add all registered tags with their stored colors
    registeredTags.forEach((tag) => {
      tagMap.set(tag.name, {
        name: tag.name,
        color: getTagColorByKey(tag.colorKey),
        scope: "project",
        projectId: tag.projectId
      })
    })

    // Add any used tags that aren't registered (with hash-based colors)
    // These are likely workspace tags or legacy tags
    usedTagNames.forEach((tagName) => {
      if (!tagMap.has(tagName)) {
        tagMap.set(tagName, {
          name: tagName,
          color: getTagColorByHash(tagName),
          scope: "project",
          projectId: projectId || undefined
        })
      }
    })

    // Sort alphabetically
    return Array.from(tagMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    )
  }, [registeredTags, usedTagNames, projectId])
}

/**
 * Returns just project tag names as strings for backwards compatibility
 */
export function useProjectTagNames(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined
): string[] {
  const tags = useProjectTags(workspaceId, projectId)
  return useMemo(() => tags.map((t) => t.name), [tags])
}
