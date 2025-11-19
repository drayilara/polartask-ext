import { useState, useRef, useEffect, KeyboardEvent } from "react"
import { useWorkspaceMembers } from "~/hooks/useWorkspaceMembers"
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
import { doc, getDoc } from "firebase/firestore"

interface CommentInputProps {
  workspaceId: string
  onSubmit: (content: string, mentions: MentionData[]) => Promise<void>
  placeholder?: string
  autoFocus?: boolean
}

export function CommentInput({
  workspaceId,
  onSubmit,
  placeholder = "Add a comment, @ to mention someone.",
  autoFocus = false
}: CommentInputProps) {
  const [content, setContent] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showMentions, setShowMentions] = useState(false)
  const [mentionSearch, setMentionSearch] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [cursorPosition, setCursorPosition] = useState(0)
  // Track mention mappings: displayName -> userId
  const [mentionMappings, setMentionMappings] = useState<Map<string, string>>(new Map())

  // Fetch current user data from Firestore (source of truth)
  const [userData, setUserData] = useState<{
    displayName: string
    photoURL: string | null
  } | null>(null)

  const mentionListRef = useRef<HTMLDivElement>(null)
  const { user } = useAuth()
  const { members } = useWorkspaceMembers(workspaceId)

  // Fetch current user's details from Firestore users collection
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
          // Fallback to auth data if Firestore doc doesn't exist yet
          setUserData({
            displayName: user.email || "Unknown",
            photoURL: null
          })
        }
      } catch (error) {
        console.error("[CommentInput] Failed to fetch user:", error)
        // Fallback to auth data on error
        setUserData({
          displayName: user.email || "Unknown",
          photoURL: null
        })
      }
    }

    fetchCurrentUser()
  }, [user?.uid, user?.email])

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

  // Handle text changes
  const handleChange = (newContent: string, newCursorPos: number) => {
    setContent(newContent)
    setCursorPosition(newCursorPos)

    // Check for mention trigger using the fresh cursor position
    const trigger = findMentionTrigger(newContent, newCursorPos)
    if (trigger) {
      setShowMentions(true)
      setMentionSearch(trigger.trigger)
      setSelectedIndex(0)
    } else {
      setShowMentions(false)
    }
  }

  // Handle mention selection
  const selectMention = (suggestion: MentionSuggestion) => {
    const trigger = findMentionTrigger(content, cursorPosition)
    if (!trigger) return

    const { newText, newCursorPosition } = insertMention(
      content,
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

    setContent(newText)
    setCursorPosition(newCursorPosition)
    setShowMentions(false)
  }

  // Handle keyboard navigation in mention list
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
      // Submit on Enter, allow new line on Shift+Enter
      e.preventDefault()
      handleSubmit()
    }
  }

  // Handle form submission
  const handleSubmit = async () => {
    const trimmedContent = content.trim()
    if (!trimmedContent || isSubmitting) return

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

      await onSubmit(trimmedContent, mentionsArray)
      setContent("")
      setCursorPosition(0)
      setMentionMappings(new Map()) // Clear mappings
    } catch (error) {
      console.error("Failed to submit comment:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Scroll selected mention into view
  useEffect(() => {
    if (showMentions && mentionListRef.current) {
      const selectedElement = mentionListRef.current.children[selectedIndex] as HTMLElement
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: "nearest" })
      }
    }
  }, [selectedIndex, showMentions])

  return (
    <div className="relative">
      <div className="flex items-start gap-3">
        {/* User Avatar - fetched from Firestore */}
        <div className="flex-shrink-0">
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

        {/* Input Field with Submit Button */}
        <div className="flex-1 relative">
          <div className="relative">
            <MentionInput
              value={content}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder={placeholder || "Add a comment, @ to mention someone."}
              autoFocus={autoFocus}
              disabled={isSubmitting}
              mentionMappings={mentionMappings}
              className="w-full pr-10 py-2 text-sm border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-400 disabled:opacity-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors duration-150"
            />

            {/* Submit arrow button - positioned inside the input area */}
            <button
              onClick={handleSubmit}
              disabled={!content.trim() || isSubmitting}
              className={`absolute right-0 top-1/2 -translate-y-1/2 transition-all duration-150 ${
                content.trim()
                  ? "text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
                  : "text-slate-300 dark:text-slate-600 cursor-not-allowed"
              } disabled:opacity-50`}
              title="Submit comment"
            >
              {isSubmitting ? (
                <div className="animate-spin h-6 w-6 border-2 border-indigo-500 dark:border-indigo-400 rounded-full border-t-transparent" />
              ) : (
                <svg
                  className="w-6 h-6"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                >
                  <path d="M10 17.625a7.625 7.625 0 1 0 0-15.25 7.625 7.625 0 0 0 0 15.25m3.042-8.07a.625.625 0 0 1-.884 0L10.625 8.02v5.466a.625.625 0 1 1-1.25 0V8.021L7.842 9.554a.625.625 0 1 1-.884-.883l2.6-2.6a.625.625 0 0 1 .884 0l2.6 2.6a.625.625 0 0 1 0 .883" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mention Dropdown */}
      {showMentions && filteredSuggestions.length > 0 && (
        <div
          ref={mentionListRef}
          className="absolute z-10 mt-1 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-48 overflow-auto"
          style={{
            left: "44px", // Account for avatar width + gap
            bottom: "100%",
            marginBottom: "4px"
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
              {/* Avatar */}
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

              {/* Name and email */}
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