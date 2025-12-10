import { useState, useRef, useEffect, KeyboardEvent } from "react"
import { CommentDoc, MentionData, FileAttachment } from "~/types/comments"
import { formatMentionsForDisplay, extractMentions } from "~/utils/mentionParser"
import { formatDistanceToNow } from "date-fns"
import { useAuth } from "~/hooks/useAuth"
import { MoreHorizontal, Edit2, Trash2, FileText, File, FileSpreadsheet, FileArchive, ExternalLink, X } from "lucide-react"
import { formatFileSize } from "~/hooks/useFileUpload"
import { useCombinedMembers } from "~/hooks/useCombinedMembers"
import {
  findMentionTrigger,
  filterMentionSuggestions,
  insertMention
} from "~/utils/mentionParser"
import { MentionSuggestion } from "~/types/comments"
import { MentionInput } from "./MentionInput"
import ImageLightbox from "./ImageLightbox"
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
  projectId?: string
  onEdit: (commentId: string, content: string, mentions: MentionData[]) => Promise<void>
  onDelete: (commentId: string) => Promise<void>
  onRemoveAttachment?: (commentId: string, attachmentUrl: string, type: 'image' | 'file') => Promise<void>
}

// Extract URLs from text
function extractUrls(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s<]+)/g
  return text.match(urlRegex) || []
}

// Get domain from URL
function getDomain(url: string): string {
  try {
    const urlObj = new URL(url)
    return urlObj.hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function CommentItem({
  comment,
  workspaceId,
  projectId,
  onEdit,
  onDelete,
  onRemoveAttachment
}: CommentItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(comment.content)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showMentions, setShowMentions] = useState(false)
  const [mentionSearch, setMentionSearch] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [cursorPosition, setCursorPosition] = useState(0)
  const [mentionMappings, setMentionMappings] = useState<Map<string, string>>(new Map())
  const [lightbox, setLightbox] = useState<{ images: string[]; index: number } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  const [userData, setUserData] = useState<{
    displayName: string
    photoURL: string | null
  } | null>(null)

  const { user, loading: authLoading } = useAuth()
  const { members } = useCombinedMembers(workspaceId, projectId)

  // Determine ownership - use comment.createdBy directly to avoid flicker
  // The user object may not be loaded yet, so we check both
  const isOwner = user?.uid === comment.createdBy
  // For positioning, we need to be more careful to avoid flicker
  // If auth is still loading, check if this comment was created by the current session
  const isOwnMessage = user?.uid === comment.createdBy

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

  const displayName = userData?.displayName || comment.createdByName || "Unknown"
  const photoURL = userData?.photoURL || comment.createdByPhoto || null

  const mentionSuggestions: MentionSuggestion[] = members
    .filter(member => member.userId !== user?.uid)
    .map(member => ({
      userId: member.userId,
      displayName: member.displayName || member.email || "Unknown",
      email: member.email || "",
      photoURL: member.customPhotoURL || member.photoURL
    }))

  const filteredSuggestions = filterMentionSuggestions(
    mentionSuggestions,
    mentionSearch.slice(1)
  )

  const handleEditChange = (newContent: string, newCursorPos: number) => {
    setEditContent(newContent)
    setCursorPosition(newCursorPos)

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
    const trimmedContent = editContent.trim()
    if (!trimmedContent || isSubmitting) return

    setIsSubmitting(true)
    try {
      const mentionsArray = Array.from(mentionMappings.entries())
        .filter(([displayName]) => {
          const mentionText = `@${displayName}`
          return trimmedContent.includes(mentionText)
        })
        .map(([displayName, userId]) => ({
          userId,
          displayName
        }))

      await onEdit(comment.id, trimmedContent, mentionsArray)
      setIsEditing(false)
      setMentionMappings(new Map())
    } catch (error: any) {
      console.error("Failed to edit comment:", error)
      alert(`Failed to edit comment: ${error.message || 'Please try again'}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancelEdit = () => {
    setEditContent(comment.content)
    setIsEditing(false)
    setShowMentions(false)
    setMentionMappings(new Map())
  }

  useEffect(() => {
    if (isEditing) {
      setEditContent(comment.content)

      if (comment.mentions && comment.mentions.length > 0) {
        const newMap = new Map<string, string>()
        comment.mentions.forEach(mention => {
          newMap.set(mention.displayName, mention.userId)
        })
        setMentionMappings(newMap)
      }
    }
  }, [isEditing, comment.content, comment.mentions])

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this comment?")) return

    setIsSubmitting(true)
    try {
      await onDelete(comment.id)
    } catch (error: any) {
      console.error("Failed to delete comment:", error)
      alert(`Failed to delete comment: ${error.message || 'Please try again'}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRemoveAttachment = async (url: string, type: 'image' | 'file') => {
    if (!onRemoveAttachment) return
    if (!confirm(`Are you sure you want to remove this ${type === 'image' ? 'image' : 'file'}?`)) return

    try {
      await onRemoveAttachment(comment.id, url, type)
    } catch (error: any) {
      console.error(`Failed to remove ${type}:`, error)
      alert(`Failed to remove ${type}: ${error.message || 'Please try again'}`)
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

  const formatTime = () => {
    if (!comment.createdAt) return ""
    const date = comment.createdAt.toDate ? comment.createdAt.toDate() : new Date(comment.createdAt)
    return formatDistanceToNow(date, { addSuffix: true })
  }

  const getFileIcon = (type: string) => {
    if (type === 'application/pdf') {
      return <FileText className="w-4 h-4 text-red-500 flex-shrink-0" />
    }
    if (type.includes('word') || type.includes('document')) {
      return <FileText className="w-4 h-4 text-blue-500 flex-shrink-0" />
    }
    if (type.includes('sheet') || type.includes('excel')) {
      return <FileSpreadsheet className="w-4 h-4 text-green-500 flex-shrink-0" />
    }
    if (type.includes('zip') || type.includes('rar') || type.includes('archive')) {
      return <FileArchive className="w-4 h-4 text-amber-500 flex-shrink-0" />
    }
    return <File className="w-4 h-4 text-slate-500 flex-shrink-0" />
  }

  // Render content with styled mentions - always use indigo for mentions
  const renderContent = () => {
    let processedText = comment.content
    const parts: React.ReactNode[] = []
    let key = 0
    let lastIndex = 0

    const mentionPositions: Array<{ start: number; end: number; displayName: string }> = []

    comment.mentions.forEach(mention => {
      const mentionText = `@${mention.displayName}`
      let searchIndex = 0

      while (searchIndex < processedText.length) {
        const index = processedText.indexOf(mentionText, searchIndex)
        if (index === -1) break

        const charAfter = processedText[index + mentionText.length]
        if (!charAfter || /[\s,;.!?]/.test(charAfter)) {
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

    mentionPositions.sort((a, b) => a.start - b.start)

    mentionPositions.forEach(mention => {
      if (mention.start > lastIndex) {
        parts.push(
          <span key={`text-${key++}`}>
            {processedText.slice(lastIndex, mention.start)}
          </span>
        )
      }

      // Always use indigo for mentions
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

    if (lastIndex < processedText.length) {
      parts.push(
        <span key={`text-${key++}`}>{processedText.slice(lastIndex)}</span>
      )
    }

    return parts.length > 0 ? parts : processedText
  }

  // Extract URLs for link previews
  const urls = extractUrls(comment.content)

  // Render link preview card - always use slate colors
  const renderLinkPreview = (url: string, index: number) => {
    const domain = getDomain(url)

    return (
      <a
        key={index}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="block mt-2 p-2.5 rounded-xl transition-colors bg-slate-200/70 dark:bg-slate-700/70 hover:bg-slate-300/70 dark:hover:bg-slate-600/70 border border-slate-300/50 dark:border-slate-600/50"
      >
        <div className="flex items-center gap-2">
          <img
            src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
            alt=""
            className="w-4 h-4 rounded-sm"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none'
            }}
          />
          <span className="text-sm font-medium truncate text-slate-700 dark:text-slate-200">
            {domain}
          </span>
          <ExternalLink className="w-3 h-3 ml-auto flex-shrink-0 text-slate-400" />
        </div>
        <p className="text-xs truncate mt-1 text-slate-500 dark:text-slate-400">
          {url}
        </p>
      </a>
    )
  }

  // Menu dropdown component to avoid duplication
  const MenuDropdown = ({ align }: { align: "start" | "end" }) => (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 outline-none">
        <MoreHorizontal className="w-4 h-4 text-slate-400" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-32">
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            setIsEditing(true)
          }}
          className="cursor-pointer"
        >
          <Edit2 className="w-3 h-3 mr-2" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            handleDelete()
          }}
          disabled={isSubmitting}
          className="text-rose-600 focus:text-rose-600 focus:bg-rose-50 cursor-pointer"
        >
          <Trash2 className="w-3 h-3 mr-2" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // Edit mode UI
  if (isEditing) {
    return (
      <div className="px-2">
        <div className="relative bg-slate-50 dark:bg-slate-800 rounded-2xl p-3">
          <MentionInput
            value={editContent}
            onChange={handleEditChange}
            onKeyDown={handleKeyDown}
            mentionMappings={mentionMappings}
            className="w-full pr-16 py-2 text-sm bg-transparent border-0 focus:outline-none"
            autoFocus
            disabled={isSubmitting}
          />

          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <button
              onClick={handleCancelEdit}
              disabled={isSubmitting}
              className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
              title="Cancel (Esc)"
              type="button"
            >
              <svg viewBox="0 0 20 20" className="w-5 h-5 fill-slate-400">
                <path d="M10 2.375a7.625 7.625 0 1 0 0 15.25 7.625 7.625 0 0 0 0-15.25m2.817 4.808a.625.625 0 0 1 0 .884L10.884 10l1.933 1.933a.625.625 0 1 1-.884.884L10 10.884l-1.933 1.933a.625.625 0 1 1-.884-.884L9.116 10 7.183 8.067a.625.625 0 1 1 .884-.884L10 9.116l1.933-1.933a.625.625 0 0 1 .884 0" />
              </svg>
            </button>

            <button
              onClick={handleSaveEdit}
              disabled={!editContent.trim() || isSubmitting}
              className="p-1.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
              title="Save (Cmd+Enter)"
              type="button"
            >
              <svg viewBox="0 0 20 20" className={`w-5 h-5 ${
                !editContent.trim() || isSubmitting ? "fill-slate-300" : "fill-indigo-500"
              }`}>
                <path d="M2.375 10a7.625 7.625 0 1 1 15.25 0 7.625 7.625 0 0 1-15.25 0m10.5-2.018a.625.625 0 1 0-1.071-.644L9.25 11.595 7.815 9.92a.625.625 0 0 0-.95.813l2 2.334a.625.625 0 0 0 1.01-.085z" />
              </svg>
            </button>
          </div>

          {showMentions && filteredSuggestions.length > 0 && (
            <div className="absolute z-10 left-0 bottom-full mb-1 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg max-h-48 overflow-auto">
              {filteredSuggestions.map((suggestion, index) => (
                <button
                  key={suggestion.userId}
                  onClick={() => selectMention(suggestion)}
                  className={`w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors ${
                    index === selectedIndex ? "bg-slate-50 dark:bg-slate-700" : ""
                  }`}
                >
                  {suggestion.photoURL ? (
                    <img src={suggestion.photoURL} alt="" className="w-6 h-6 rounded-full" />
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
                      <div className="text-xs text-slate-500">{suggestion.email}</div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="text-xs text-slate-500 mt-1.5 px-1">Press Esc to cancel</p>
      </div>
    )
  }

  // Don't render until auth is loaded to prevent position flickering
  if (authLoading) {
    return null
  }

  // All messages - left aligned with avatar (unified layout)
  return (
    <div className="flex gap-2.5 items-start">
      {/* Avatar */}
      <div className="flex-shrink-0 mt-0.5">
        {photoURL ? (
          <img src={photoURL} alt={displayName} className="w-8 h-8 rounded-full" />
        ) : (
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {displayName[0].toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col items-start max-w-[85%]">
        {/* Name */}
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-0.5 px-1">
          {displayName}
        </span>

        {/* Bubble with menu */}
        <div className="flex items-start gap-1">
          <div className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl rounded-bl-md px-4 py-2.5 shadow-sm overflow-hidden min-w-0">
            {/* Images */}
            {comment.imageUrls && comment.imageUrls.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {comment.imageUrls.map((url, index) => (
                  <div key={index} className="relative group/img inline-block">
                    <img
                      src={url}
                      alt=""
                      className="max-h-40 max-w-full rounded-xl cursor-zoom-in hover:opacity-90 transition-opacity"
                      onClick={() => setLightbox({ images: comment.imageUrls!, index })}
                    />
                    {isOwner && onRemoveAttachment && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRemoveAttachment(url, 'image')
                        }}
                        className="absolute -top-1.5 -right-1.5 p-1 bg-slate-700 hover:bg-slate-600 text-white rounded-full shadow-md transition-colors opacity-0 group-hover/img:opacity-100"
                        title="Remove image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Files */}
            {comment.fileAttachments && comment.fileAttachments.length > 0 && (
              <div className="flex flex-col gap-1.5 mb-2">
                {comment.fileAttachments.map((file, index) => (
                  <div key={index} className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-200/50 dark:bg-slate-700/50 border border-slate-300/50 dark:border-slate-600/50">
                    <a
                      href={file.url}
                      target={file.type === 'application/pdf' ? '_blank' : undefined}
                      download={file.type !== 'application/pdf' ? file.name : undefined}
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 flex-1 min-w-0 hover:opacity-80 transition-opacity"
                    >
                      {getFileIcon(file.type)}
                      <span className="flex-1 text-sm text-slate-700 dark:text-slate-300 truncate">{file.name}</span>
                      <span className="text-xs text-slate-400 flex-shrink-0">{formatFileSize(file.size)}</span>
                    </a>
                    {isOwner && onRemoveAttachment && (
                      <button
                        onClick={() => handleRemoveAttachment(file.url, 'file')}
                        className="p-0.5 hover:bg-slate-300/50 dark:hover:bg-slate-600/50 rounded transition-colors flex-shrink-0"
                        title="Remove file"
                      >
                        <X className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Text content */}
            {comment.content && (
              <p className="text-base whitespace-pre-wrap break-all leading-relaxed">
                {renderContent()}
              </p>
            )}

            {/* Link previews */}
            {urls.length > 0 && (
              <div className="mt-1 overflow-hidden">
                {urls.slice(0, 2).map((url, index) => renderLinkPreview(url, index))}
              </div>
            )}
          </div>

          {/* Menu button - always visible for owner */}
          {isOwner && (
            <div className="flex-shrink-0 pt-1">
              <MenuDropdown align="end" />
            </div>
          )}
        </div>

        {/* Timestamp */}
        <div className="flex items-center gap-1.5 mt-1 px-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {formatTime()}
          </span>
          {comment.isEdited && (
            <span className="text-xs text-slate-400 dark:text-slate-500 italic">
              (edited)
            </span>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <ImageLightbox
          key={`lightbox-${lightbox.index}`}
          images={lightbox.images}
          initialIndex={lightbox.index}
          open={true}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  )
}
