import { useState, useRef, useEffect, KeyboardEvent } from "react"
import { Paperclip, X, FileText, File, FileSpreadsheet, FileArchive, Send, Smile } from "lucide-react"
import { EmojiPicker } from "@ferrucc-io/emoji-picker"
import { useCombinedMembers } from "~/hooks/useCombinedMembers"
import { useImageUpload } from "~/hooks/useImageUpload"
import { useFileUpload, formatFileSize, isImageFile, type FileAttachment } from "~/hooks/useFileUpload"
import { MentionSuggestion, MentionData } from "~/types/comments"
import {
  findMentionTrigger,
  filterMentionSuggestions,
  insertMention,
  extractMentions
} from "~/utils/mentionParser"
import { useAuth } from "~/hooks/useAuth"
import { MentionInput } from "./MentionInput"
import { db } from "~/utils/firebase"
import { useShadowRoot } from "~/context/ShadowRootContext"
import { doc, getDoc } from "firebase/firestore"

interface CommentInputProps {
  workspaceId: string
  projectId?: string
  taskId?: string
  onSubmit: (content: string, mentions: MentionData[], imageUrls?: string[], fileAttachments?: FileAttachment[]) => Promise<void>
  placeholder?: string
  autoFocus?: boolean
}

export function CommentInput({
  workspaceId,
  projectId,
  taskId,
  onSubmit,
  placeholder = "Add a note...",
  autoFocus = false
}: CommentInputProps) {
  const [content, setContent] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showMentions, setShowMentions] = useState(false)
  const [mentionSearch, setMentionSearch] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [cursorPosition, setCursorPosition] = useState(0)
  const [mentionMappings, setMentionMappings] = useState<Map<string, string>>(new Map())

  const [uploadedImageUrls, setUploadedImageUrls] = useState<string[]>([])
  const [uploadedFiles, setUploadedFiles] = useState<FileAttachment[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const emojiPickerRef = useRef<HTMLDivElement>(null)
  const { upload: uploadImage } = useImageUpload({ maxSizeMB: 10, maxDimension: 2000 })
  const { upload: uploadFile } = useFileUpload({ maxSizeMB: 100 })

  const [userData, setUserData] = useState<{
    displayName: string
    photoURL: string | null
  } | null>(null)

  const mentionListRef = useRef<HTMLDivElement>(null)
  const { user } = useAuth()
  const { members } = useCombinedMembers(workspaceId, projectId)
  const shadowRoot = useShadowRoot()

  useEffect(() => {
    if (!user?.uid) return

    const fetchCurrentUser = async () => {
      try {
        const userDoc = await getDoc(doc(db, "users", user.uid))
        if (userDoc.exists()) {
          const data = userDoc.data()
          setUserData({
            displayName: data.displayName || user.email || "Unknown",
            photoURL: data.customPhotoURL || data.photoURL || null
          })
        } else {
          setUserData({
            displayName: user.email || "Unknown",
            photoURL: null
          })
        }
      } catch (error) {
        console.error("[CommentInput] Failed to fetch user:", error)
        setUserData({
          displayName: user.email || "Unknown",
          photoURL: null
        })
      }
    }

    fetchCurrentUser()
  }, [user?.uid, user?.email])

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

  const handleChange = (newContent: string, newCursorPos: number) => {
    setContent(newContent)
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
    const trigger = findMentionTrigger(content, cursorPosition)
    if (!trigger) return

    const { newText, newCursorPosition } = insertMention(
      content,
      cursorPosition,
      suggestion,
      trigger.trigger.length
    )

    setMentionMappings(prev => {
      const newMap = new Map(prev)
      newMap.set(suggestion.displayName, suggestion.userId)
      return newMap
    })

    setContent(newText)
    setCursorPosition(newCursorPosition)
    setShowMentions(false)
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
          e.preventDefault()
          selectMention(filteredSuggestions[selectedIndex])
          break
        case "Escape":
          e.preventDefault()
          setShowMentions(false)
          break
      }
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setIsUploading(true)

    for (const file of Array.from(files)) {
      try {
        const filename = `${Date.now()}_${Math.random().toString(36).slice(2)}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
        const path = `workspaces/${workspaceId}/comments/${taskId}/${filename}`

        if (isImageFile(file)) {
          const downloadURL = await uploadImage(file, path)
          setUploadedImageUrls(prev => [...prev, downloadURL])
        } else {
          const fileAttachment = await uploadFile(file, path)
          setUploadedFiles(prev => [...prev, fileAttachment])
        }
      } catch (error) {
        console.error("Failed to upload file:", error)
      }
    }

    setIsUploading(false)
    e.target.value = ""
  }

  const handleRemoveImage = (index: number) => {
    setUploadedImageUrls(prev => prev.filter((_, i) => i !== index))
  }

  const handleRemoveFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index))
  }

  // Close emoji picker when clicking outside
  // Use shadowRoot for event listening since we're inside Shadow DOM
  useEffect(() => {
    if (!showEmojiPicker) return

    // Use shadowRoot if available, fallback to document
    const eventTarget = shadowRoot || document

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(target)) {
        setShowEmojiPicker(false)
      }
    }

    // Small delay to prevent immediate close from the click that opened it
    const timeoutId = setTimeout(() => {
      eventTarget.addEventListener('mousedown', handleClickOutside as EventListener)
    }, 10)

    return () => {
      clearTimeout(timeoutId)
      eventTarget.removeEventListener('mousedown', handleClickOutside as EventListener)
    }
  }, [showEmojiPicker, shadowRoot])

  // Handle emoji selection
  const handleEmojiSelect = (emoji: string) => {
    const newContent = content + emoji
    setContent(newContent)
    setCursorPosition(newContent.length)
    setShowEmojiPicker(false)
  }

  const getFileIcon = (type: string) => {
    if (type === 'application/pdf') {
      return <FileText className="w-4 h-4 text-red-500" />
    }
    if (type.includes('word') || type.includes('document')) {
      return <FileText className="w-4 h-4 text-blue-500" />
    }
    if (type.includes('sheet') || type.includes('excel')) {
      return <FileSpreadsheet className="w-4 h-4 text-green-500" />
    }
    if (type.includes('zip') || type.includes('rar') || type.includes('archive')) {
      return <FileArchive className="w-4 h-4 text-amber-500" />
    }
    return <File className="w-4 h-4 text-slate-500" />
  }

  const handleSubmit = async () => {
    const trimmedContent = content.trim()
    const hasImages = uploadedImageUrls.length > 0
    const hasFiles = uploadedFiles.length > 0
    if ((!trimmedContent && !hasImages && !hasFiles) || isSubmitting || isUploading) return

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

      await onSubmit(
        trimmedContent,
        mentionsArray,
        hasImages ? uploadedImageUrls : undefined,
        hasFiles ? uploadedFiles : undefined
      )

      setContent("")
      setCursorPosition(0)
      setMentionMappings(new Map())
      setUploadedImageUrls([])
      setUploadedFiles([])
    } catch (error) {
      console.error("Failed to submit comment:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    if (showMentions && mentionListRef.current) {
      const selectedElement = mentionListRef.current.children[selectedIndex] as HTMLElement
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: "nearest" })
      }
    }
  }, [selectedIndex, showMentions])

  const hasContent = content.trim() || uploadedImageUrls.length > 0 || uploadedFiles.length > 0

  return (
    <div className="relative">
      {/* Uploading indicator */}
      {isUploading && (
        <div className="flex items-center gap-2 mb-2 px-3 text-sm text-slate-500">
          <div className="animate-spin h-4 w-4 border-2 border-indigo-500 rounded-full border-t-transparent" />
          Uploading...
        </div>
      )}

      {/* Uploaded image previews */}
      {uploadedImageUrls.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2 px-3">
          {uploadedImageUrls.map((url, index) => (
            <div key={index} className="relative inline-block">
              <img
                src={url}
                alt={`Attachment ${index + 1}`}
                className="h-16 w-auto rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
              />
              <button
                onClick={() => handleRemoveImage(index)}
                className="absolute -top-1.5 -right-1.5 p-1 bg-slate-700 hover:bg-slate-600 text-white rounded-full shadow-md transition-colors"
                title="Remove image"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Uploaded file previews */}
      {uploadedFiles.length > 0 && (
        <div className="flex flex-col gap-1 mb-2 px-3">
          {uploadedFiles.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {getFileIcon(file.type)}
              <span className="flex-1 text-sm text-slate-700 dark:text-slate-300 truncate">
                {file.name}
              </span>
              <span className="text-xs text-slate-400">
                {formatFileSize(file.size)}
              </span>
              <button
                onClick={() => handleRemoveFile(index)}
                className="p-0.5 hover:bg-slate-200 dark:hover:bg-slate-600 rounded transition-colors"
                title="Remove file"
              >
                <X className="w-3.5 h-3.5 text-slate-500" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Chat Input Bar */}
      <div className="flex items-end gap-2 p-2 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700">
        {/* Avatar */}
        <div className="flex-shrink-0 mb-1">
          {userData?.photoURL ? (
            <img
              src={userData.photoURL}
              alt={userData.displayName}
              className="w-8 h-8 rounded-full"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {(userData?.displayName || "?")[0].toUpperCase()}
              </span>
            </div>
          )}
        </div>

        {/* Input Field */}
        <div className="flex-1 relative">
          <MentionInput
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            autoFocus={autoFocus}
            disabled={isSubmitting}
            mentionMappings={mentionMappings}
            className="w-full py-2 px-1 text-base bg-transparent border-0 focus:outline-none disabled:opacity-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 flex-shrink-0 mb-1 relative">
          {/* Emoji button */}
          <button
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            disabled={isSubmitting}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full disabled:opacity-50 transition-colors"
            title="Insert emoji"
            type="button"
          >
            <Smile className="w-5 h-5" />
          </button>

          {/* Emoji Picker */}
          {showEmojiPicker && (
            <div
              ref={emojiPickerRef}
              className="absolute bottom-full right-0 mb-2 z-50"
            >
              <EmojiPicker
                onEmojiSelect={handleEmojiSelect}
                emojiSize={32}
                emojisPerRow={8}
              >
                <EmojiPicker.Header>
                  <EmojiPicker.Input placeholder="Search emoji..." />
                </EmojiPicker.Header>
                <EmojiPicker.Group>
                  <EmojiPicker.List />
                </EmojiPicker.Group>
              </EmojiPicker>
            </div>
          )}

          {/* Attachment button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || isSubmitting}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full disabled:opacity-50 transition-colors"
            title="Attach files"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar,.csv,.json,.xml,.md,.rtf,.pages,.numbers,.key"
            onChange={handleFileSelect}
            className="hidden"
            multiple
          />

          {/* Send button */}
          <button
            onClick={handleSubmit}
            disabled={!hasContent || isSubmitting || isUploading}
            className={`p-2 rounded-full transition-all duration-150 ${
              hasContent && !isUploading
                ? "bg-indigo-500 hover:bg-indigo-600 text-white shadow-sm"
                : "bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed"
            } disabled:opacity-50`}
            title="Send (Enter)"
          >
            {isSubmitting ? (
              <div className="animate-spin h-5 w-5 border-2 border-white rounded-full border-t-transparent" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mention Dropdown */}
      {showMentions && filteredSuggestions.length > 0 && (
        <div
          ref={mentionListRef}
          className="absolute z-10 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg max-h-48 overflow-auto"
          style={{
            left: "48px",
            bottom: "100%",
            marginBottom: "8px"
          }}
        >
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
                  className="w-6 h-6 rounded-full flex-shrink-0"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center flex-shrink-0">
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
  )
}
