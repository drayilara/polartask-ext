import { useState, useEffect } from "react"
import { CommentInput } from "./CommentInput"
import { CommentItem } from "./CommentItem"
import { useComments } from "~/hooks/useComments"
import { MessageSquare, ChevronDown } from "lucide-react"
import { type MentionData } from "~/types/comments"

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
  // Debug logging for props
  useEffect(() => {
    console.log('CommentsSection mounted with props:', {
      taskId,
      projectId,
      workspaceId
    })
  }, [taskId, projectId, workspaceId])

  const {
    comments,
    hasMore,
    loading,
    error,
    addComment,
    editComment,
    deleteComment,
    loadMore
  } = useComments(workspaceId, projectId, taskId)

  const [isLoadingMore, setIsLoadingMore] = useState(false)

  const handleAddComment = async (content: string, mentions: MentionData[]) => {
    console.log('CommentsSection handleAddComment called')
    await addComment(content, mentions)
  }

  const handleEditComment = async (commentId: string, content: string, mentions: MentionData[]) => {
    console.log('CommentsSection handleEditComment called with:', { commentId, content, mentions })
    await editComment(commentId, content, mentions)
  }

  const handleDeleteComment = async (commentId: string) => {
    console.log('CommentsSection handleDeleteComment called with commentId:', commentId)
    await deleteComment(commentId)
  }

  const handleLoadMore = async () => {
    setIsLoadingMore(true)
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

      {/* Comments List */}
      <div className="space-y-4 mb-4">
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
              No comments yet. Be the first to comment!
            </p>
          </div>
        ) : (
          <>
            {/* Show newest comments first (they're already sorted desc from the hook) */}
            {comments.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                workspaceId={workspaceId}
                onEdit={handleEditComment}
                onDelete={handleDeleteComment}
              />
            ))}

            {/* Load More Button */}
            {hasMore && (
              <div className="text-center pt-2">
                <button
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="inline-flex items-center gap-1 px-3 py-1 text-sm text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors disabled:opacity-50"
                >
                  {isLoadingMore ? (
                    <>
                      <div className="animate-spin h-3 w-3 border-2 border-slate-400 dark:border-slate-500 rounded-full border-t-transparent" />
                      Loading...
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4" />
                      Load more comments
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Comment Input */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
        <CommentInput
          workspaceId={workspaceId}
          onSubmit={handleAddComment}
        />
      </div>
    </div>
  )
}