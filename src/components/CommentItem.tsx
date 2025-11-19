import { useState, useRef, useEffect, KeyboardEvent } from "react"
import { CommentDoc, MentionData } from "~/types/comments"
import { formatMentionsForDisplay, extractMentions } from "~/utils/mentionParser"
import { formatDistanceToNow } from "date-fns"
import { useAuth } from "~/hooks/useAuth"
import { MoreHorizontal, Edit2, Trash2 } from "lucide-react"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
import {
  findMentionTrigger,
  filterMentionSuggestions,
  insertMention
} from "~/utils/mentionParser"
import { MentionSuggestion } from "~/types/comments"
import { MentionInput } from "./MentionInput"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "~/components/ui/dropdown-menu"
import { db } from "~/utils/firebase"
import { doc, getDoc } from "firebase/firestore"

interface CommentItemProps {
  comment: CommentDoc
  workspaceId: string
  onEdit: (commentId: string, content: string, mentions: MentionData[]) => Promise<void>
  onDelete: (commentId: string) => Promise<void>
}

export function CommentItem({
  comment,
  workspaceId,
  onEdit,
  onDelete
}: CommentItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(comment.content)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showMentions, setShowMentions] = useState(false)
  const [mentionSearch, setMentionSearch] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [cursorPosition, setCursorPosition] = useState(0)
  // Track mention mappings: displayName -> userId
  const [mentionMappings, setMentionMappings] = useState<Map<string, string>>(new Map())

  // Fetch fresh user data from Firestore (source of truth)
  const [userData, setUserData] = useState<{
    displayName: string
    photoURL: string | null
  } | null>(null)

  const { user } = useAuth()
  const { members } = useWorkspaceMembers(workspaceId)

  const isOwner = user?.uid === comment.createdBy

  // Fetch commenter details from Firestore users collection
  useEffect(() => {
    if (!comment.createdBy) return

    const fetchUser = async () => {
      try {
        const userDoc = await getDoc(doc(db, "users", comment.createdBy))
        if (userDoc.exists()) {
          const data = userDoc.data()
          setUserData({
            displayName: data.displayName || data.email || "Unknown",
            photoURL: data.customPhotoURL || data.photoURL || null
          })
        }
      } catch (error) {
        console.error("[CommentItem] Failed to fetch user:", error)
      }
    }

    fetchUser()
  }, [comment.createdBy])

  // Use Firestore data with fallback to comment doc
  const displayName = userData?.displayName || comment.createdByName || "Unknown"
  const photoURL = userData?.photoURL || comment.createdByPhoto || null

  // Convert members to mention suggestions
  const mentionSuggestions: MentionSuggestion[] = members.map(member => ({
    userId: member.userId,
    displayName: member.displayName || member.email || "Unknown",
    email: member.email || "",
    photoURL: member.customPhotoURL || member.photoURL
  }))

  // Filter suggestions based on search
  const filteredSuggestions = filterMentionSuggestions(
    mentionSuggestions,
    mentionSearch.slice(1) // Remove @ from search
  )

  const handleEditChange = (newContent: string, newCursorPos: number) => {
    setEditContent(newContent)
    setCursorPosition(newCursorPos)

    // Check for mention trigger using fresh cursor position
    const trigger = findMentionTrigger(newContent, newCursorPos)
    if (trigger) {
      setShowMentions(true)
      setMentionSearch(trigger.trigger)
      setSelectedIndex(0)
    } else {
      setShowMentions(false)
    }
  }

  const selectMention = (suggestion: MentionSuggestion) => {
    const trigger = findMentionTrigger(editContent, cursorPosition)
    if (!trigger) return

    const { newText, newCursorPosition } = insertMention(
      editContent,
      cursorPosition,
      suggestion,
      trigger.trigger.length
    )

    // Track the mention mapping (displayName -> userId)
    setMentionMappings(prev => {
      const newMap = new Map(prev)
      newMap.set(suggestion.displayName, suggestion.userId)
      return newMap
    })

    setEditContent(newText)
    setCursorPosition(newCursorPosition)
    setShowMentions(false)
  }

  const handleSaveEdit = async () => {
    console.log('handleSaveEdit called')
    const trimmedContent = editContent.trim()
    if (!trimmedContent || isSubmitting) {
      console.log('Edit cancelled - no content or already submitting')
      return
    }

    setIsSubmitting(true)
    try {
      // Build mentions array from mappings by checking which ones are in the text
      const mentionsArray = Array.from(mentionMappings.entries())
        .filter(([displayName]) => {
          // Check if this mention appears in the content
          const mentionText = `@${displayName}`
          return trimmedContent.includes(mentionText)
        })
        .map(([displayName, userId]) => ({
          userId,
          displayName
        }))

      console.log('Calling onEdit with:', { commentId: comment.id, content: trimmedContent, mentions: mentionsArray })
      await onEdit(comment.id, trimmedContent, mentionsArray)
      setIsEditing(false)
      setMentionMappings(new Map()) // Clear mappings
    } catch (error: any) {
      console.error("Failed to edit comment:", error)
      alert(`Failed to edit comment: ${error.message || 'Please try again'}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancelEdit = () => {
    console.log('handleCancelEdit called')
    setEditContent(comment.content)
    setIsEditing(false)
    setShowMentions(false)
    setMentionMappings(new Map()) // Clear mappings
  }

  // Initialize mention mappings when entering edit mode
  useEffect(() => {
    if (isEditing) {
      setEditContent(comment.content)

      // Initialize mention mappings from comment.mentions array
      if (comment.mentions && comment.mentions.length > 0) {
        const newMap = new Map<string, string>()

        // Build mappings from MentionData array
        comment.mentions.forEach(mention => {
          newMap.set(mention.displayName, mention.userId)
        })

        setMentionMappings(newMap)
      }
    }
  }, [isEditing, comment.content, comment.mentions])

  const handleDelete = async () => {
    console.log('handleDelete called')
    if (!confirm("Are you sure you want to delete this comment?")) {
      console.log('Delete cancelled by user')
      return
    }

    console.log('Delete confirmed, proceeding...')
    setIsSubmitting(true)
    try {
      console.log('Calling onDelete with commentId:', comment.id)
      await onDelete(comment.id)
    } catch (error: any) {
      console.error("Failed to delete comment:", error)
      alert(`Failed to delete comment: ${error.message || 'Please try again'}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentions && filteredSuggestions.length > 0) {
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault()
          setSelectedIndex(Math.max(0, selectedIndex - 1))
          break
        case "ArrowDown":
          e.preventDefault()
          setSelectedIndex(Math.min(filteredSuggestions.length - 1, selectedIndex + 1))
          break
        case "Enter":
          if (showMentions) {
            e.preventDefault()
            selectMention(filteredSuggestions[selectedIndex])
          } else if (e.metaKey || e.ctrlKey) {
            e.preventDefault()
            handleSaveEdit()
          }
          break
        case "Escape":
          e.preventDefault()
          if (showMentions) {
            setShowMentions(false)
          } else {
            handleCancelEdit()
          }
          break
      }
    } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSaveEdit()
    } else if (e.key === "Escape") {
      e.preventDefault()
      handleCancelEdit()
    }
  }

  // Format timestamp
  const formatTime = () => {
    if (!comment.createdAt) return ""
    const date = comment.createdAt.toDate ? comment.createdAt.toDate() : new Date(comment.createdAt)
    return formatDistanceToNow(date, { addSuffix: true })
  }

  // Render comment content with styled mentions using exact string matching
  const renderContent = () => {
    let processedText = comment.content
    const parts: React.ReactNode[] = []
    let key = 0
    let lastIndex = 0

    // Build a map of all mention positions in the text
    const mentionPositions: Array<{ start: number; end: number; displayName: string }> = []

    // For each mention in the comment, find its exact position
    comment.mentions.forEach(mention => {
      const mentionText = `@${mention.displayName}`
      let searchIndex = 0

      // Find all occurrences of this mention
      while (searchIndex < processedText.length) {
        const index = processedText.indexOf(mentionText, searchIndex)
        if (index === -1) break

        // Verify it's followed by space/punctuation/end
        const charAfter = processedText[index + mentionText.length]
        if (!charAfter || /[\s,;.!?]/.test(charAfter)) {
          // Check it's not already part of a longer mention we've found
          const overlaps = mentionPositions.some(
            pos => index >= pos.start && index < pos.end
          )
          if (!overlaps) {
            mentionPositions.push({
              start: index,
              end: index + mentionText.length,
              displayName: mention.displayName
            })
          }
        }

        searchIndex = index + 1
      }
    })

    // Sort mentions by position
    mentionPositions.sort((a, b) => a.start - b.start)

    // Build the rendered content with styled mentions
    mentionPositions.forEach(mention => {
      // Add text before mention
      if (mention.start > lastIndex) {
        parts.push(
          <span key={`text-${key++}`}>
            {processedText.slice(lastIndex, mention.start)}
          </span>
        )
      }

      // Add styled mention
      parts.push(
        <span
          key={`mention-${key++}`}
          className="text-indigo-600 dark:text-indigo-400 font-medium"
        >
          @{mention.displayName}
        </span>
      )

      lastIndex = mention.end
    })

    // Add remaining text
    if (lastIndex < processedText.length) {
      parts.push(
        <span key={`text-${key++}`}>{processedText.slice(lastIndex)}</span>
      )
    }

    return parts.length > 0 ? parts : processedText
  }

  return (
    <div className="flex gap-3 group">
      {/* Avatar */}
      <div className="flex-shrink-0">
        {photoURL ? (
          <img
            src={photoURL}
            alt={displayName}
            className="w-8 h-8 rounded-full"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {displayName[0].toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-sm text-slate-900 dark:text-slate-100">
            {displayName}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {formatTime()}
          </span>
          {comment.isEdited && (
            <span className="text-xs text-slate-500 dark:text-slate-400 italic">
              (edited)
            </span>
          )}

          {/* Menu button - only show for comment owner */}
          {isOwner && !isEditing && (
            <div className="ml-auto">
              <DropdownMenu>
                <DropdownMenuTrigger className="p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity outline-none hover:bg-slate-100 dark:hover:bg-slate-700">
                  <MoreHorizontal className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-36">
                  <DropdownMenuItem
                    onClick={() => setIsEditing(true)}
                    className="cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleDelete}
                    disabled={isSubmitting}
                    className="text-rose-600 focus:text-rose-600 focus:bg-rose-50 data-[highlighted]:bg-rose-50 data-[highlighted]:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>

        {/* Comment body */}
        {isEditing ? (
          <div className="relative">
            <div className="relative">
              <MentionInput
                value={editContent}
                onChange={handleEditChange}
                onKeyDown={handleKeyDown}
                mentionMappings={mentionMappings}
                className="w-full pr-16 py-2 text-sm bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 transition-colors"
                autoFocus
                disabled={isSubmitting}
              />

              {/* Inline action buttons */}
              <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {/* Cancel button */}
                <button
                  onClick={handleCancelEdit}
                  disabled={isSubmitting}
                  className="p-1 transition-colors disabled:opacity-50"
                  title="Cancel (Esc)"
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="w-6 h-6 fill-slate-400 dark:fill-slate-500"
                  >
                    <path d="M10 2.375a7.625 7.625 0 1 0 0 15.25 7.625 7.625 0 0 0 0-15.25m2.817 4.808a.625.625 0 0 1 0 .884L10.884 10l1.933 1.933a.625.625 0 1 1-.884.884L10 10.884l-1.933 1.933a.625.625 0 1 1-.884-.884L9.116 10 7.183 8.067a.625.625 0 1 1 .884-.884L10 9.116l1.933-1.933a.625.625 0 0 1 .884 0" />
                  </svg>
                </button>

                {/* Save button */}
                <button
                  onClick={handleSaveEdit}
                  disabled={!editContent.trim() || isSubmitting}
                  className="p-1 transition-colors disabled:opacity-50"
                  title="Save (Enter)"
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="w-6 h-6 transition-colors"
                    style={{ fill: isSubmitting || !editContent.trim() ? 'rgb(148 163 184)' : 'rgb(99 102 241)' }}
                  >
                    <path d="M2.375 10a7.625 7.625 0 1 1 15.25 0 7.625 7.625 0 0 1-15.25 0m10.5-2.018a.625.625 0 1 0-1.071-.644L9.25 11.595 7.815 9.92a.625.625 0 0 0-.95.813l2 2.334a.625.625 0 0 0 1.01-.085z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Help text */}
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">
              Press Esc to cancel
            </span>

            {/* Mention dropdown for editing */}
            {showMentions && filteredSuggestions.length > 0 && (
              <div className="absolute z-10 mt-1 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-48 overflow-auto">
                {filteredSuggestions.map((suggestion, index) => (
                  <button
                    key={suggestion.userId}
                    onClick={() => selectMention(suggestion)}
                    className={`w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors ${
                      index === selectedIndex ? "bg-slate-50 dark:bg-slate-700" : ""
                    }`}
                  >
                    {suggestion.photoURL ? (
                      <img
                        src={suggestion.photoURL}
                        alt={suggestion.displayName}
                        className="w-6 h-6 rounded-full"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          {suggestion.displayName[0].toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 text-left">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {suggestion.displayName}
                      </div>
                      {suggestion.email && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {suggestion.email}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
            {renderContent()}
          </p>
        )}
      </div>
    </div>
  )
}