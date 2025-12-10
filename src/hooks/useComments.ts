import { useState, useEffect } from "react"
import { db } from "~/utils/firebase"
import {
  createComment,
  updateComment,
  deleteComment,
  getComments
} from "~/utils/db"
import { CommentDoc, MentionData } from "~/types/comments"
import { onSnapshot, collection, query, where, orderBy, doc, getDoc } from "firebase/firestore"
import { useAuth } from "./useAuth"
import type { TaskDoc } from "~/utils/db"
import { sendCommentNotifications } from "~/utils/commentNotifications"
import { deleteImageFromStorage } from "~/utils/imageCleanup"
import type { FileAttachment } from "~/types/comments"

export function useComments(
  workspaceId: string | null | undefined,
  projectId: string | null | undefined,
  taskId: string | null | undefined
) {
  const [comments, setComments] = useState<CommentDoc[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastDoc, setLastDoc] = useState<any>(null)
  const { user } = useAuth()

  // Load initial comments and set up real-time listener
  useEffect(() => {
    if (!workspaceId || !projectId || !taskId) {
      setComments([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    // Set up real-time listener for new comments
    const commentsQuery = query(
      collection(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`),
      orderBy("createdAt", "desc")
    )

    const unsubscribe = onSnapshot(
      commentsQuery,
      (snapshot) => {
        const allComments = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as CommentDoc))

        // Keep only the most recent 5 comments initially
        const recentComments = allComments.slice(0, 5)
        setComments(recentComments)
        setHasMore(allComments.length > 5)

        // Store the last document for pagination
        if (recentComments.length > 0) {
          setLastDoc(snapshot.docs[4]) // 5th document (index 4)
        }

        setLoading(false)
      },
      (err) => {
        console.error("Error fetching comments:", err)
        setError(err.message)
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [workspaceId, projectId, taskId])

  // Add a new comment
  const addComment = async (content: string, mentions: MentionData[], imageUrls?: string[], fileAttachments?: FileAttachment[]) => {
    if (!workspaceId || !projectId || !taskId || !user) {
      throw new Error("Missing required data")
    }

    try {
      // Fetch fresh user data from Firestore users collection (source of truth)
      const userDocRef = doc(db, "users", user.uid)
      const userDocSnap = await getDoc(userDocRef)
      const userData = userDocSnap.exists() ? userDocSnap.data() : null

      // Priority: customPhotoURL → photoURL → fallback
      const displayName = userData?.displayName || user.email || "Unknown"
      const photoURL = userData?.customPhotoURL || userData?.photoURL || ""

      // Create the comment
      const newCommentId = await createComment(db, workspaceId, projectId, taskId, {
        content,
        mentions,
        imageUrls,
        fileAttachments,
        createdBy: user.uid,
        createdByName: displayName,
        createdByPhoto: photoURL
      })

      // Auto-follow the commenter (non-blocking)
      const { autoFollowTask } = await import("~/utils/taskFollowers")
      autoFollowTask(taskId, projectId, workspaceId, user.uid).catch(err =>
        console.error("[useComments] Auto-follow failed:", err)
      )

      // Fetch task and send notifications (non-blocking)
      getTaskAndSendNotifications(workspaceId, projectId, taskId, newCommentId, "added").catch(err =>
        console.error("[useComments] Failed to send notifications:", err)
      )

      // Real-time listener will automatically update the comments
    } catch (err: any) {
      console.error("Failed to add comment:", err)
      throw new Error("Failed to add comment. Please try again.")
    }
  }

  // Edit an existing comment
  const editComment = async (commentId: string, content: string, mentions: MentionData[]) => {
    console.log('useComments editComment called with:', { commentId, content, mentions })
    console.log('Current state:', { workspaceId, projectId, taskId, userId: user?.uid })

    if (!workspaceId || !projectId || !taskId || !user) {
      console.error('Missing required data for edit:', { workspaceId, projectId, taskId, userId: user?.uid })
      throw new Error("Missing required data")
    }

    try {
      console.log('Calling updateComment in db...')
      await updateComment(db, workspaceId, projectId, taskId, commentId, {
        content,
        mentions
      })
      console.log('updateComment completed successfully')

      // Send notifications for edit (non-blocking, with grace period check)
      getTaskAndSendNotifications(workspaceId, projectId, taskId, commentId, "edited").catch(err =>
        console.error("[useComments] Failed to send edit notifications:", err)
      )

      // Real-time listener will automatically update the comments
    } catch (err: any) {
      console.error("Failed to edit comment:", err)
      throw new Error("Failed to edit comment. Please try again.")
    }
  }

  // Delete a comment (soft delete)
  const deleteCommentFunc = async (commentId: string) => {
    console.log('useComments deleteComment called with commentId:', commentId)
    console.log('Current state:', { workspaceId, projectId, taskId, userId: user?.uid })

    if (!workspaceId || !projectId || !taskId || !user) {
      console.error('Missing required data for delete:', { workspaceId, projectId, taskId, userId: user?.uid })
      throw new Error("Missing required data")
    }

    try {
      console.log('Calling deleteComment in db...')

      // Fetch comment BEFORE deleting (for notification with preview)
      const commentRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`)
      const commentSnap = await getDoc(commentRef)
      const commentData = commentSnap.exists()
        ? { id: commentSnap.id, ...commentSnap.data() } as CommentDoc
        : null

      await deleteComment(db, workspaceId, projectId, taskId, commentId)
      console.log('deleteComment completed successfully')

      // Clean up attached images from storage (non-blocking)
      if (commentData?.imageUrls && commentData.imageUrls.length > 0) {
        commentData.imageUrls.forEach(imageUrl => {
          deleteImageFromStorage(imageUrl).catch(err =>
            console.error("[useComments] Failed to delete comment image:", err)
          )
        })
      }

      // Send notifications for delete (non-blocking, with grace period check)
      if (commentData) {
        getTaskAndSendNotifications(workspaceId, projectId, taskId, commentId, "deleted", commentData).catch(err =>
          console.error("[useComments] Failed to send delete notifications:", err)
        )
      }

      // Real-time listener will automatically update the comments
    } catch (err: any) {
      console.error("Failed to delete comment:", err)
      throw new Error("Failed to delete comment. Please try again.")
    }
  }

  // Load more comments
  const loadMore = async () => {
    if (!workspaceId || !projectId || !taskId || !lastDoc) {
      return
    }

    try {
      const { comments: moreComments, lastDoc: newLastDoc, hasMore: moreAvailable } =
        await getComments(db, workspaceId, projectId, taskId, 5, lastDoc)

      // Append to existing comments
      setComments(prev => [...prev, ...moreComments])
      setLastDoc(newLastDoc)
      setHasMore(moreAvailable)
    } catch (err: any) {
      console.error("Failed to load more comments:", err)
      setError("Failed to load more comments. Please try again.")
    }
  }

  /**
   * Helper function to fetch task and comment, then send notifications
   * Used for all comment actions (added, edited, deleted)
   */
  async function getTaskAndSendNotifications(
    workspaceId: string,
    projectId: string,
    taskId: string,
    commentId: string,
    action: "added" | "edited" | "deleted",
    preloadedCommentData?: CommentDoc
  ): Promise<void> {
    try {
      // Fetch task document
      const taskRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}`)
      const taskSnap = await getDoc(taskRef)

      if (!taskSnap.exists()) {
        console.log("[getTaskAndSendNotifications] Task not found, skipping notifications")
        return
      }

      const taskData = { id: taskSnap.id, ...taskSnap.data() } as TaskDoc

      // Fetch comment document (unless preloaded for delete)
      let commentData: CommentDoc | null = preloadedCommentData || null

      if (!commentData) {
        const commentRef = doc(db, `workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments/${commentId}`)
        const commentSnap = await getDoc(commentRef)

        if (!commentSnap.exists()) {
          console.log("[getTaskAndSendNotifications] Comment not found, skipping notifications")
          return
        }

        commentData = { id: commentSnap.id, ...commentSnap.data() } as CommentDoc
      }

      // Send notifications
      await sendCommentNotifications(commentData, taskData, action)
    } catch (error) {
      console.error("[getTaskAndSendNotifications] Error:", error)
      // Don't throw - notifications should never break the main flow
    }
  }

  // Remove a single attachment (image or file) from a comment
  const removeAttachment = async (
    commentId: string,
    attachmentUrl: string,
    type: 'image' | 'file'
  ) => {
    if (!workspaceId || !projectId || !taskId || !user) {
      throw new Error("Missing required data")
    }

    try {
      // Get current comment from state
      const comment = comments.find(c => c.id === commentId)
      if (!comment) {
        throw new Error("Comment not found")
      }

      // Build updated arrays
      let updatedImageUrls: string[] | undefined
      let updatedFileAttachments: FileAttachment[] | undefined

      if (type === 'image') {
        updatedImageUrls = (comment.imageUrls || []).filter(url => url !== attachmentUrl)
        await updateComment(db, workspaceId, projectId, taskId, commentId, {
          imageUrls: updatedImageUrls
        })
      } else {
        updatedFileAttachments = (comment.fileAttachments || []).filter(file => file.url !== attachmentUrl)
        await updateComment(db, workspaceId, projectId, taskId, commentId, {
          fileAttachments: updatedFileAttachments
        })
      }

      // Delete from Firebase Storage (non-blocking)
      deleteImageFromStorage(attachmentUrl).catch(err =>
        console.error("[useComments] Failed to delete attachment from storage:", err)
      )

      // Real-time listener will automatically update the comments
    } catch (err: any) {
      console.error("Failed to remove attachment:", err)
      throw new Error("Failed to remove attachment. Please try again.")
    }
  }

  return {
    comments,
    hasMore,
    loading,
    error,
    addComment,
    editComment,
    deleteComment: deleteCommentFunc,
    removeAttachment,
    loadMore
  }
}