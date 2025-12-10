// useAllProjectTags.ts
import { useEffect, useState, useMemo } from "react"
import {
  collection,
  collectionGroup,
  onSnapshot,
  query,
  where
} from "firebase/firestore"
import { db } from "~/utils/firebase"
import type { ProjectTagDoc, TagWithColor } from "~/types/tags"
import { getTagColorByKey } from "~/utils/tagColors"
import { useWorkspaceTags } from "./useWorkspaceTags"

export type AllTagsResult = {
  workspaceTags: TagWithColor[]
  projectTags: TagWithColor[]
  allTags: TagWithColor[]
}

/**
 * Hook to fetch all tags across all projects in a workspace for My Tasks view.
 * Combines workspace tags (global) with project tags from all projects.
 * Deduplicates by name - workspace tags take precedence.
 * Returns separate lists for UI grouping plus a combined list.
 */
export function useAllProjectTags(
  workspaceId: string | null | undefined
): AllTagsResult {
  const workspaceTags = useWorkspaceTags(workspaceId)
  const [allProjectTags, setAllProjectTags] = useState<ProjectTagDoc[]>([])

  // Listen to all project tags across all projects in the workspace
  useEffect(() => {
    if (!workspaceId) {
      setAllProjectTags([])
      return
    }

    // Use collectionGroup to query all "tags" subcollections under projects
    // Note: This requires a Firestore index on the collectionGroup "tags"
    const tagsQuery = query(
      collectionGroup(db, "tags"),
      where("projectId", "!=", null) // Only project tags have projectId
    )

    const unsub = onSnapshot(
      tagsQuery,
      (snapshot) => {
        // Filter to only tags from this workspace by checking the document path
        const tags = snapshot.docs
          .filter((doc) => {
            // Path format: workspaces/{wid}/projects/{pid}/tags/{tagId}
            const pathParts = doc.ref.path.split("/")
            return pathParts[1] === workspaceId
          })
          .map((doc) => ({
            id: doc.id,
            ...doc.data()
          })) as ProjectTagDoc[]
        setAllProjectTags(tags)
      },
      (error) => {
        // If collectionGroup query fails (no index), fall back to empty
        console.warn(
          "Could not fetch project tags. Ensure Firestore index exists.",
          error
        )
        setAllProjectTags([])
      }
    )

    return () => unsub()
  }, [workspaceId])

  return useMemo(() => {
    // Create a set of workspace tag names for deduplication
    const workspaceTagNames = new Set(workspaceTags.map((t) => t.name))

    // Convert project tags to TagWithColor and deduplicate
    // Keep only unique names across all projects (first occurrence wins)
    const seenProjectTagNames = new Set<string>()
    const uniqueProjectTags: TagWithColor[] = []

    allProjectTags.forEach((tag) => {
      if (!workspaceTagNames.has(tag.name) && !seenProjectTagNames.has(tag.name)) {
        seenProjectTagNames.add(tag.name)
        uniqueProjectTags.push({
          name: tag.name,
          color: getTagColorByKey(tag.colorKey),
          scope: "project",
          projectId: tag.projectId
        })
      }
    })

    // Sort project tags alphabetically
    uniqueProjectTags.sort((a, b) => a.name.localeCompare(b.name))

    // Combine: workspace tags first, then unique project tags
    const allTags = [...workspaceTags, ...uniqueProjectTags].sort((a, b) =>
      a.name.localeCompare(b.name)
    )

    return {
      workspaceTags,
      projectTags: uniqueProjectTags,
      allTags
    }
  }, [workspaceTags, allProjectTags])
}

/**
 * Returns just the combined tag names from all projects
 */
export function useAllProjectTagNames(
  workspaceId: string | null | undefined
): string[] {
  const { allTags } = useAllProjectTags(workspaceId)
  return useMemo(() => allTags.map((t) => t.name), [allTags])
}
