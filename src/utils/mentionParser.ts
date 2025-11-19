import { MentionSuggestion, ParsedMention } from "~/types/comments"

/**
 * Parses a comment text to extract mentioned user IDs
 * Format: @[userId:displayName] in the text
 * Example: "Hey @[user123:John Doe] can you check this?"
 * Returns: ["user123"]
 */
export function extractMentions(text: string): string[] {
  const mentionRegex = /@\[([^:]+):([^\]]+)\]/g
  const mentions: string[] = []
  let match

  while ((match = mentionRegex.exec(text)) !== null) {
    const userId = match[1]
    if (!mentions.includes(userId)) {
      mentions.push(userId)
    }
  }

  return mentions
}

/**
 * Parses text to find all mention positions for highlighting
 * Returns array of mention objects with position info
 */
export function parseMentionsForDisplay(text: string): ParsedMention[] {
  const mentionRegex = /@\[([^:]+):([^\]]+)\]/g
  const mentions: ParsedMention[] = []
  let match

  while ((match = mentionRegex.exec(text)) !== null) {
    mentions.push({
      userId: match[1],
      displayName: match[2],
      startIndex: match.index,
      endIndex: match.index + match[0].length
    })
  }

  return mentions
}

/**
 * Formats text with mentions for display (converts @[userId:name] to just @name)
 */
export function formatMentionsForDisplay(text: string): string {
  return text.replace(/@\[([^:]+):([^\]]+)\]/g, "@$2")
}

/**
 * Inserts a mention at cursor position in text
 * Now inserts plain @displayName format (no userId in text)
 */
export function insertMention(
  text: string,
  cursorPosition: number,
  mention: MentionSuggestion,
  triggerLength: number = 1 // Length of the trigger text (e.g., "@" or "@jo")
): { newText: string; newCursorPosition: number } {
  const before = text.slice(0, cursorPosition - triggerLength)
  const after = text.slice(cursorPosition)
  const mentionText = `@${mention.displayName} `
  const newText = before + mentionText + after
  const newCursorPosition = before.length + mentionText.length

  return { newText, newCursorPosition }
}

/**
 * Finds the current mention trigger in text (if any)
 * Returns the trigger text and its start position, or null if no trigger
 */
export function findMentionTrigger(
  text: string,
  cursorPosition: number
): { trigger: string; startPosition: number } | null {
  // Look backwards from cursor for @
  let startPos = cursorPosition - 1

  while (startPos >= 0) {
    const char = text[startPos]

    if (char === "@") {
      // Found the @ symbol
      const trigger = text.slice(startPos, cursorPosition)

      // Check if it's a valid trigger (not already part of a mention)
      // A valid trigger should not be followed by [
      if (cursorPosition < text.length && text[cursorPosition] === "[") {
        return null
      }

      return {
        trigger,
        startPosition: startPos
      }
    }

    // Stop if we hit a space or newline (can't be part of a mention trigger)
    if (char === " " || char === "\n") {
      break
    }

    startPos--
  }

  return null
}

/**
 * Filters mention suggestions based on search query
 */
export function filterMentionSuggestions(
  suggestions: MentionSuggestion[],
  query: string
): MentionSuggestion[] {
  const normalizedQuery = query.toLowerCase().trim()

  if (!normalizedQuery) {
    return suggestions
  }

  return suggestions.filter(suggestion => {
    const name = suggestion.displayName.toLowerCase()
    const email = suggestion.email.toLowerCase()

    return name.includes(normalizedQuery) || email.includes(normalizedQuery)
  })
}

/**
 * Renders comment text with highlighted mentions
 * Returns an array of text parts and mention components
 */
export function renderCommentWithMentions(
  text: string
): Array<{ type: "text" | "mention"; content: string; userId?: string }> {
  const parts: Array<{ type: "text" | "mention"; content: string; userId?: string }> = []
  const mentionRegex = /@\[([^:]+):([^\]]+)\]/g
  let lastIndex = 0
  let match

  while ((match = mentionRegex.exec(text)) !== null) {
    // Add text before mention
    if (match.index > lastIndex) {
      parts.push({
        type: "text",
        content: text.slice(lastIndex, match.index)
      })
    }

    // Add mention
    parts.push({
      type: "mention",
      content: `@${match[2]}`,
      userId: match[1]
    })

    lastIndex = match.index + match[0].length
  }

  // Add remaining text
  if (lastIndex < text.length) {
    parts.push({
      type: "text",
      content: text.slice(lastIndex)
    })
  }

  return parts
}