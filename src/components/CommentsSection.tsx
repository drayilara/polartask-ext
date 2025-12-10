import { useState, useEffect, useRef } from "react"
import { CommentInput } from "./CommentInput"
import { CommentItem } from "./CommentItem"
import { useComments } from "~/hooks/useComments"
import { MessageSquare, ChevronUp } from "lucide-react"
import { type MentionData, type FileAttachment } from "~/types/comments"

interface CommentsSectionProps {
  taskId: string
  projectId: string
  workspaceId: string
}

export function CommentsSection({
  taskId,
  projectId,
  workspaceId
}: CommentsSectionProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const isLoadingMoreRef = useRef(false)
  const prevNewestCommentIdRef = useRef<string | null>(null)

  const {
    comments,
    hasMore,
    loading,
    error,
    addComment,
    editComment,
    deleteComment,
    removeAttachment,
    loadMore
  } = useComments(workspaceId, projectId, taskId)

  const [isLoadingMore, setIsLoadingMore] = useState(false)

  // Reverse comments to show oldest first (chat style)
  const sortedComments = [...comments].reverse()

  // Get the newest comment ID (last in original array, which is first/most recent)
  const newestCommentId = comments.length > 0 ? comments[0].id : null

  // Scroll to bottom only when a NEW comment is added (not when loading older comments)
  useEffect(() => {
    // Skip if we're loading more (older) comments
    if (isLoadingMoreRef.current) {
      isLoadingMoreRef.current = false
      return
    }

    // Only scroll if the newest comment changed (new comment was added)
    if (
      messagesEndRef.current &&
      newestCommentId &&
      newestCommentId !== prevNewestCommentIdRef.current
    ) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" })
    }

    prevNewestCommentIdRef.current = newestCommentId
  }, [newestCommentId])

  const handleAddComment = async (content: string, mentions: MentionData[], imageUrls?: string[], fileAttachments?: FileAttachment[]) => {
    await addComment(content, mentions, imageUrls, fileAttachments)
  }

  const handleEditComment = async (commentId: string, content: string, mentions: MentionData[]) => {
    await editComment(commentId, content, mentions)
  }

  const handleDeleteComment = async (commentId: string) => {
    await deleteComment(commentId)
  }

  const handleRemoveAttachment = async (commentId: string, attachmentUrl: string, type: 'image' | 'file') => {
    await removeAttachment(commentId, attachmentUrl, type)
  }

  const handleLoadMore = async () => {
    setIsLoadingMore(true)
    isLoadingMoreRef.current = true // Flag to prevent scroll-to-bottom
    try {
      await loadMore()
    } finally {
      setIsLoadingMore(false)
    }
  }

  return (
    <div className="mt-6 py-6 border-t border-slate-200 dark:border-slate-700">
      {/* Section Header */}
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="w-4 h-4 text-slate-500 dark:text-slate-400" />
        <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
          Comments
        </h3>
        {comments.length > 0 && (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            ({comments.length})
          </span>
        )}
      </div>

      {/* Messages Area */}
      <div className="space-y-3 mb-4 max-h-[400px] overflow-y-auto px-1">
        {loading && comments.length === 0 ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin h-5 w-5 border-2 border-slate-300 dark:border-slate-600 rounded-full border-t-transparent" />
          </div>
        ) : error ? (
          <div className="text-sm text-red-600 dark:text-red-400 text-center py-4">
            Failed to load comments. Please try again.
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-8">
            <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No comments yet. Add one below!
            </p>
          </div>
        ) : (
          <>
            {/* Load More Button - at top since oldest first */}
            {hasMore && (
              <div className="text-center pb-2">
                <button
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors disabled:opacity-50"
                >
                  {isLoadingMore ? (
                    <>
                      <div className="animate-spin h-3 w-3 border-2 border-slate-400 rounded-full border-t-transparent" />
                      Loading...
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      Load earlier comments
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Loading indicator for earlier comments */}
            {isLoadingMore && (
              <div className="flex items-center justify-center gap-2 py-3">
                <div className="animate-spin h-4 w-4 border-2 border-indigo-500 rounded-full border-t-transparent" />
                <span className="text-xs text-slate-500 dark:text-slate-400">Loading earlier comments...</span>
              </div>
            )}

            {/* Messages - oldest first */}
            {sortedComments.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                workspaceId={workspaceId}
                projectId={projectId}
                onEdit={handleEditComment}
                onDelete={handleDeleteComment}
                onRemoveAttachment={handleRemoveAttachment}
              />
            ))}

            {/* Scroll anchor */}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Chat Input */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
        <CommentInput
          workspaceId={workspaceId}
          projectId={projectId}
          taskId={taskId}
          onSubmit={handleAddComment}
          placeholder="Add a comment..."
        />
      </div>
    </div>
  )
}
