// Tag color mapping utility
// Uses Notion-inspired color palette with hash-based assignment

export type TagColor = {
  bg: string
  text: string
  border: string
}

// Notion-inspired color palette using Tailwind's closest matches
// Order matters for sequential/predictable color distribution
const tagColorPalette: TagColor[] = [
  {
    // Gray (default/neutral)
    bg: "bg-gray-100",
    text: "text-gray-700",
    border: "border-gray-200"
  },
  {
    // Brown/Amber (Tailwind doesn't have brown, amber is closest)
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200"
  },
  {
    // Orange
    bg: "bg-orange-50",
    text: "text-orange-700",
    border: "border-orange-200"
  },
  {
    // Yellow
    bg: "bg-yellow-50",
    text: "text-yellow-700",
    border: "border-yellow-200"
  },
  {
    // Green
    bg: "bg-green-50",
    text: "text-green-700",
    border: "border-green-200"
  },
  {
    // Blue
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200"
  },
  {
    // Purple/Violet
    bg: "bg-violet-50",
    text: "text-violet-700",
    border: "border-violet-200"
  },
  {
    // Pink
    bg: "bg-pink-50",
    text: "text-pink-700",
    border: "border-pink-200"
  },
  {
    // Red/Rose
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200"
  }
]

/**
 * Get color for a tag based on its name using hash-based assignment
 * This ensures the same tag always gets the same color across the workspace
 * No keyword matching - colors are assigned based on hash for consistency
 */
export function getTagColor(tagName: string): TagColor {
  const normalized = tagName.toLowerCase().trim()

  // Hash-based color assignment for consistent colors
  // Same tag will always get the same color
  let hash = 0
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32-bit integer
  }

  // Use absolute value and modulo to select a color from the palette
  const colorIndex = Math.abs(hash) % tagColorPalette.length
  return tagColorPalette[colorIndex]
}

/**
 * Get all available colors in the palette
 * Useful for color picker UI in tag management
 */
export function getAllTagColors(): TagColor[] {
  return tagColorPalette
}

/**
 * Get a specific color by index
 * Useful for manual color assignment in tag management
 */
export function getTagColorByIndex(index: number): TagColor {
  return tagColorPalette[index % tagColorPalette.length]
}