// src/hooks/useCombinedMembers.ts
import { useMemo } from "react"
import { useWorkspaceMembers } from "./useWorkspaceMembers"
import { useBoardMembers } from "./useBoardMembers"

export type CombinedMember = {
  userId: string
  email?: string
  displayName?: string
  photoURL?: string
  customPhotoURL?: string
  role?: "owner" | "admin" | "member"
  isBoardOnly: boolean
}

export type UseCombinedMembersReturn = {
  members: CombinedMember[]
  workspaceMembers: CombinedMember[]
  boardOnlyMembers: CombinedMember[]
  loading: boolean
}

/**
 * Hook to combine workspace members with board-specific members.
 *
 * - Workspace members have access to all boards
 * - Board-only members only have access to specific boards they were invited to
 *
 * @param workspaceId - The workspace ID
 * @param projectId - Optional project/board ID to filter board-only members
 * @returns Combined list of members with isBoardOnly flag for visual distinction
 */
export function useCombinedMembers(
  workspaceId: string | null | undefined,
  projectId?: string | null | undefined
): UseCombinedMembersReturn {
  const { members: workspaceMembers, loading: wsLoading } = useWorkspaceMembers(workspaceId)
  const { members: boardMembers, loading: bmLoading } = useBoardMembers(
    workspaceId,
    projectId || null
  )

  const result = useMemo(() => {
    // Map workspace members (they have access to all boards)
    const wsMembers: CombinedMember[] = workspaceMembers.map(m => ({
      userId: m.userId,
      email: m.email,
      displayName: m.displayName,
      photoURL: m.photoURL,
      customPhotoURL: m.customPhotoURL,
      role: m.role,
      isBoardOnly: false
    }))

    // Get set of workspace member IDs to exclude from board-only list
    const wsUserIds = new Set(wsMembers.map(m => m.userId))

    // Map board-only members (exclude if they're already workspace members)
    const boMembers: CombinedMember[] = boardMembers
      .filter(m => !wsUserIds.has(m.userId))
      .map(m => ({
        userId: m.userId,
        email: m.email,
        displayName: m.displayName,
        photoURL: m.photoURL,
        customPhotoURL: m.customPhotoURL,
        role: m.role,
        isBoardOnly: true
      }))

    return {
      members: [...wsMembers, ...boMembers],
      workspaceMembers: wsMembers,
      boardOnlyMembers: boMembers
    }
  }, [workspaceMembers, boardMembers])

  return {
    ...result,
    loading: wsLoading || bmLoading
  }
}
