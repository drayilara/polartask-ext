// Tag color mapping utility
// Uses hex values for inline styles (Tailwind JIT compatible)

import type { TagColor } from "~/types/tags"

// Bold, distinct color palette with full hex values for inline styles
export const TAG_COLORS: TagColor[] = [
  { key: 'red', name: 'Red', hex: '#dc2626', bgHex: '#fee2e2', textHex: '#991b1b', borderHex: '#fca5a5' },
  { key: 'orange', name: 'Orange', hex: '#f97316', bgHex: '#ffedd5', textHex: '#9a3412', borderHex: '#fdba74' },
  { key: 'yellow', name: 'Yellow', hex: '#eab308', bgHex: '#fef9c3', textHex: '#854d0e', borderHex: '#fde047' },
  { key: 'green', name: 'Green', hex: '#16a34a', bgHex: '#dcfce7', textHex: '#166534', borderHex: '#86efac' },
  { key: 'cyan', name: 'Cyan', hex: '#06b6d4', bgHex: '#cffafe', textHex: '#155e75', borderHex: '#67e8f9' },
  { key: 'blue', name: 'Blue', hex: '#2563eb', bgHex: '#dbeafe', textHex: '#1e40af', borderHex: '#93c5fd' },
  { key: 'purple', name: 'Purple', hex: '#9333ea', bgHex: '#f3e8ff', textHex: '#6b21a8', borderHex: '#d8b4fe' },
  { key: 'pink', name: 'Pink', hex: '#ec4899', bgHex: '#fce7f3', textHex: '#9d174d', borderHex: '#f9a8d4' },
]

// Default color for new tags
export const DEFAULT_TAG_COLOR = TAG_COLORS[5] // blue

/**
 * Convert hex to RGB
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      }
    : { r: 99, g: 102, b: 241 } // fallback to indigo
}

/**
 * Convert RGB to hex
 */
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => {
    const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16)
    return hex.length === 1 ? '0' + hex : hex
  }).join('')
}

/**
 * Lighten a color by mixing with white
 */
function lightenColor(hex: string, amount: number): string {
  const rgb = hexToRgb(hex)
  return rgbToHex(
    rgb.r + (255 - rgb.r) * amount,
    rgb.g + (255 - rgb.g) * amount,
    rgb.b + (255 - rgb.b) * amount
  )
}

/**
 * Darken a color by reducing brightness
 */
function darkenColor(hex: string, amount: number): string {
  const rgb = hexToRgb(hex)
  return rgbToHex(
    rgb.r * (1 - amount),
    rgb.g * (1 - amount),
    rgb.b * (1 - amount)
  )
}

/**
 * Create a custom color from hex value with generated variants
 */
export function createCustomColor(hex: string): TagColor {
  return {
    key: `custom-${hex.replace('#', '')}`,
    name: 'Custom',
    hex: hex,
    bgHex: lightenColor(hex, 0.85),    // Very light background
    textHex: darkenColor(hex, 0.45),   // Dark text
    borderHex: lightenColor(hex, 0.5), // Medium border
  }
}

/**
 * Get tag color by key
 */
export function getTagColorByKey(key: string): TagColor {
  // Handle custom colors
  if (key.startsWith('custom-')) {
    return createCustomColor(`#${key.replace('custom-', '')}`)
  }
  return TAG_COLORS.find(c => c.key === key) || DEFAULT_TAG_COLOR
}

/**
 * Get a random tag color for new tags
 */
export function getRandomTagColor(): TagColor {
  return TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)]
}

/**
 * Get color for a tag based on its name using hash-based assignment
 * Used as fallback when tag doesn't have a stored color
 */
export function getTagColorByHash(tagName: string): TagColor {
  const normalized = tagName.toLowerCase().trim()

  let hash = 0
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }

  const colorIndex = Math.abs(hash) % TAG_COLORS.length
  return TAG_COLORS[colorIndex]
}

/**
 * Get all available colors in the palette
 */
export function getAllTagColors(): TagColor[] {
  return TAG_COLORS
}

// Legacy export for backwards compatibility
export type { TagColor }
export const getTagColor = getTagColorByHash
