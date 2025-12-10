import React, { useRef, useEffect, KeyboardEvent } from "react"

interface MentionInputProps {
  value: string
  onChange: (value: string, cursorPosition: number) => void
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void
  placeholder?: string
  autoFocus?: boolean
  disabled?: boolean
  className?: string
  mentionMappings: Map<string, string> // displayName -> userId
}

/**
 * Single-textarea input component for mentions
 * Uses exact string matching via mentionMappings to handle backspace and styling
 * Mentions stored as plain @displayName text
 */
export function MentionInput({
  value,
  onChange,
  onKeyDown,
  placeholder = "Type @ to mention someone",
  autoFocus = false,
  disabled = false,
  className = "",
  mentionMappings
}: MentionInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Handle input changes
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value
    const cursorPos = e.target.selectionStart || 0
    onChange(newValue, cursorPos)
  }

  // Handle backspace to delete entire mentions using exact string matching
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Backspace" && textareaRef.current) {
      const cursorPos = textareaRef.current.selectionStart
      const beforeCursor = value.slice(0, cursorPos)

      // Check if cursor is right after any known mention
      for (const displayName of mentionMappings.keys()) {
        const mentionText = `@${displayName}`
        const mentionWithSpace = `${mentionText} `

        // Check if cursor is right after mention (with or without trailing space)
        if (beforeCursor.endsWith(mentionText) || beforeCursor.endsWith(mentionWithSpace)) {
          e.preventDefault()

          // Find where the mention starts
          const textToDelete = beforeCursor.endsWith(mentionWithSpace) ? mentionWithSpace : mentionText
          const mentionStart = cursorPos - textToDelete.length
          const newValue = value.slice(0, mentionStart) + value.slice(cursorPos)
          onChange(newValue, mentionStart)

          // Set cursor position after deletion
          setTimeout(() => {
            if (textareaRef.current) {
              textareaRef.current.setSelectionRange(mentionStart, mentionStart)
            }
          }, 0)
          return
        }
      }
    }

    if (onKeyDown) {
      onKeyDown(e)
    }
  }

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [value])

  // Auto-focus
  useEffect(() => {
    if (autoFocus && textareaRef.current) {
      textareaRef.current.focus()
    }
  }, [autoFocus])

  return (
    <div className="relative w-full">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className={`${className} w-full resize-none overflow-hidden ${
          disabled ? "opacity-50 cursor-not-allowed" : ""
        }`}
        style={{
          minHeight: "32px"
        }}
        rows={1}
      />
    </div>
  )
}