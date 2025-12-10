// useCombinedTags.ts
import { useMemo } from "react"
import { useWorkspaceTags } from "./useWorkspaceTags"
import { useProjectTags } from "./useProjectTags"
import type { TagWithColor } from "~/types/tags"

export type CombinedTagsResult = {
  workspaceTags: TagWithColor[]
  projectTags: TagWithColor[]
  allTags: TagWithColor[]
}

/**
 * Hook that combines workspace tags and project tags for a specific project.
 * Deduplicates by name - workspace tags take precedence over project tags.
 * Returns separate lists plus a combined list for autocomplete.
 */
export function useCombinedTags(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined
): CombinedTagsResult {
  const workspaceTags = useWorkspaceTags(workspaceId)
  const projectTags = useProjectTags(workspaceId, projectId)

  return useMemo(() => {
    // Create a set of workspace tag names for deduplication
    const workspaceTagNames = new Set(workspaceTags.map((t) => t.name))

    // Filter project tags that don't exist at workspace level
    const uniqueProjectTags = projectTags.filter(
      (t) => !workspaceTagNames.has(t.name)
    )

    // Combine: workspace tags first (higher precedence), then unique project tags
    const allTags = [...workspaceTags, ...uniqueProjectTags].sort((a, b) =>
      a.name.localeCompare(b.name)
    )

    return {
      workspaceTags,
      projectTags: uniqueProjectTags,
      allTags
    }
  }, [workspaceTags, projectTags])
}

/**
 * Returns just the combined tag names for backwards compatibility
 */
export function useCombinedTagNames(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined
): string[] {
  const { allTags } = useCombinedTags(workspaceId, projectId)
  return useMemo(() => allTags.map((t) => t.name), [allTags])
}
