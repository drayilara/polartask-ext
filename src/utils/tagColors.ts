// Tag color mapping utility
// Automatically assigns colors to tags based on common patterns

export type TagColor = {
  bg: string
  text: string
  border: string
}

const tagColorPalette: Record<string, TagColor> = {
  red: {
    bg: "bg-red-100",
    text: "text-red-700",
    border: "border-red-200"
  },
  orange: {
    bg: "bg-orange-100",
    text: "text-orange-700",
    border: "border-orange-200"
  },
  yellow: {
    bg: "bg-yellow-100",
    text: "text-yellow-700",
    border: "border-yellow-200"
  },
  green: {
    bg: "bg-green-100",
    text: "text-green-700",
    border: "border-green-200"
  },
  blue: {
    bg: "bg-blue-100",
    text: "text-blue-700",
    border: "border-blue-200"
  },
  purple: {
    bg: "bg-purple-100",
    text: "text-purple-700",
    border: "border-purple-200"
  },
  pink: {
    bg: "bg-pink-100",
    text: "text-pink-700",
    border: "border-pink-200"
  },
  gray: {
    bg: "bg-gray-100",
    text: "text-gray-700",
    border: "border-gray-200"
  }
}

// Keywords mapped to colors
const colorKeywords: Record<string, string[]> = {
  red: ["bug", "urgent", "critical", "blocked", "error", "failed", "issue"],
  orange: ["high", "important", "priority", "warning"],
  yellow: ["documentation", "docs", "review", "testing", "test", "pending"],
  green: ["backend", "api", "approved", "ready", "done", "completed", "success"],
  blue: ["feature", "enhancement", "new", "improvement"],
  purple: ["design", "ui", "ux", "frontend", "styling"],
  pink: ["research", "planning", "discussion", "meeting"],
  gray: ["misc", "other", "general", "task"]
}

/**
 * Get color for a tag based on its name
 * Uses smart matching against common keywords
 */
export function getTagColor(tagName: string): TagColor {
  const normalized = tagName.toLowerCase().trim()

  // Check for keyword matches
  for (const [color, keywords] of Object.entries(colorKeywords)) {
    if (keywords.some((keyword) => normalized.includes(keyword))) {
      return tagColorPalette[color]
    }
  }

  // Hash-based color assignment for consistent colors for unknown tags
  const hash = normalized.split("").reduce((acc, char) => {
    return char.charCodeAt(0) + ((acc << 5) - acc)
  }, 0)

  const colors = Object.keys(tagColorPalette)
  const colorIndex = Math.abs(hash) % colors.length
  return tagColorPalette[colors[colorIndex]]
}
