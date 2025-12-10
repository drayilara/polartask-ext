import { useState } from "react"
import { CommentInput } from "./CommentInput"
import { MessageSquare, Pencil, Trash2, X, Check } from "lucide-react"
import type { PendingComment, MentionData } from "~/types/comments"

interface PendingCommentsSectionProps {
  workspaceId: string
  projectId?: string
  pendingComments: PendingComment[]
  onAddComment: (content: string, mentions: MentionData[]) => void
  onEditComment: (id: string, content: string, mentions: MentionData[]) => void
  onDeleteComment: (id: string) => void
}

export function PendingCommentsSection({
  workspaceId,
  projectId,
  pendingComments,
  onAddComment,
  onEditComment,
  onDeleteComment
}: PendingCommentsSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState("")

  const handleStartEdit = (comment: PendingComment) => {
    setEditingId(comment.id)
    setEditContent(comment.content)
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditContent("")
  }

  const handleSaveEdit = (comment: PendingComment) => {
    if (editContent.trim()) {
      // Extract mentions from the edited content
      // For simplicity, we keep the original mentions if they're still in the text
      const remainingMentions = comment.mentions.filter(m =>
        editContent.includes(`@${m.displayName}`)
      )
      onEditComment(comment.id, editContent.trim(), remainingMentions)
    }
    setEditingId(null)
    setEditContent("")
  }

  const handleAddComment = async (content: string, mentions: MentionData[]) => {
    onAddComment(content, mentions)
  }

  return (
    <div className="mt-6 py-6 border-t border-slate-200">
      {/* Section Header */}
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="w-4 h-4 text-slate-500" />
        <h3 className="text-sm font-medium text-slate-900">
          Comments
        </h3>
        {pendingComments.length > 0 && (
          <span className="text-xs text-slate-500">
            ({pendingComments.length})
          </span>
        )}
      </div>

      {/* Pending Comments List */}
      <div className="space-y-3 mb-4">
        {pendingComments.length === 0 ? (
          <div className="text-center py-6">
            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">
              Add a comment to get started
            </p>
          </div>
        ) : (
          pendingComments.map((comment) => (
            <div
              key={comment.id}
              className="group p-3 bg-slate-50 border border-slate-200 rounded-xl"
            >
              {editingId === comment.id ? (
                // Edit Mode
                <div className="space-y-2">
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                    rows={2}
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={handleCancelEdit}
                      className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                      title="Cancel"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleSaveEdit(comment)}
                      disabled={!editContent.trim()}
                      className="p-1.5 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Save"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                // View Mode
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-slate-700 flex-1 whitespace-pre-wrap">
                    {comment.content}
                  </p>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleStartEdit(comment)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                      title="Edit comment"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteComment(comment.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="Delete comment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Show mentions */}
              {comment.mentions.length > 0 && editingId !== comment.id && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {comment.mentions.map((mention) => (
                    <span
                      key={mention.userId}
                      className="inline-flex items-center px-2 py-0.5 text-xs bg-indigo-100 text-indigo-700 rounded-full"
                    >
                      @{mention.displayName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Comment Input */}
      <CommentInput
        workspaceId={workspaceId}
        projectId={projectId}
        onSubmit={handleAddComment}
        placeholder="Add a comment, @ to mention someone..."
      />
    </div>
  )
}
