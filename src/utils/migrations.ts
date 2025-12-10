// src/utils/migrations.ts
// One-time migrations for data schema changes

import {
  collection,
  getDocs,
  updateDoc,
  doc,
  getCountFromServer,
  type Firestore
} from "firebase/firestore"

/**
 * Migrate comment counts for all tasks in a workspace.
 * Counts comments in each task's subcollection and updates the task's commentCount field.
 *
 * @param db - Firestore instance
 * @param workspaceId - Workspace to migrate
 * @returns Number of tasks updated
 */
export async function migrateCommentCounts(
  db: Firestore,
  workspaceId: string
): Promise<number> {
  let tasksUpdated = 0

  try {
    // Get all projects in the workspace
    const projectsSnap = await getDocs(
      collection(db, `workspaces/${workspaceId}/projects`)
    )

    for (const projectDoc of projectsSnap.docs) {
      const projectId = projectDoc.id

      // Get all tasks in this project
      const tasksSnap = await getDocs(
        collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks`)
      )

      for (const taskDoc of tasksSnap.docs) {
        const taskId = taskDoc.id
        const taskData = taskDoc.data()

        // Skip if commentCount already exists and is a number
        if (typeof taskData.commentCount === 'number') {
          continue
        }

        // Count comments in this task's subcollection
        const commentsRef = collection(
          db,
          `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`
        )
        const countSnap = await getCountFromServer(commentsRef)
        const commentCount = countSnap.data().count

        // Update task with comment count (even if 0, to mark as migrated)
        if (commentCount > 0) {
          await updateDoc(
            doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`),
            { commentCount }
          )
          tasksUpdated++
        }
      }
    }

    console.log(`[Migration] Comment counts migrated for ${tasksUpdated} tasks in workspace ${workspaceId}`)
    return tasksUpdated
  } catch (error) {
    console.error("[Migration] Failed to migrate comment counts:", error)
    throw error
  }
}

/**
 * Check if a migration has already been run for this workspace
 */
export function hasMigrationRun(migrationKey: string): boolean {
  try {
    return localStorage.getItem(migrationKey) === 'done'
  } catch {
    return false
  }
}

/**
 * Mark a migration as complete for this workspace
 */
export function markMigrationComplete(migrationKey: string): void {
  try {
    localStorage.setItem(migrationKey, 'done')
  } catch {
    // localStorage might not be available
  }
}

/**
 * Get the migration key for comment counts
 */
export function getCommentCountMigrationKey(workspaceId: string): string {
  return `pt_comment_count_migration_${workspaceId}`
}
