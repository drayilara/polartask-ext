import type { Timestamp } from "firebase/firestore"

// Tag color definition with hex values for inline styles
export type TagColor = {
  key: string
  name: string
  hex: string       // Primary color (for dot/swatch)
  bgHex: string     // Light background color
  textHex: string   // Dark text color
  borderHex: string // Border color
  // Legacy Tailwind classes (kept for backwards compat)
  bg?: string
  text?: string
  border?: string
  dot?: string
}

// Workspace tag stored in Firestore (admin-only creation)
// Path: workspaces/{workspaceId}/tags/{tagName}
export type WorkspaceTagDoc = {
  id: string
  name: string          // lowercase, unique within workspace
  colorKey: string      // references TagColor.key
  createdAt: Timestamp
  createdBy: string     // userId who created this tag
}

// Project tag stored in Firestore (any member can create)
// Path: workspaces/{workspaceId}/projects/{projectId}/tags/{tagName}
export type ProjectTagDoc = {
  id: string
  name: string          // lowercase, unique within project
  colorKey: string      // references TagColor.key
  createdAt: Timestamp
  createdBy: string     // userId who created this tag
  projectId: string     // reference to parent project
}

// Tag with resolved color info for use in components
export type TagWithColor = {
  name: string
  color: TagColor
  scope: "workspace" | "project"  // indicates where this tag is defined
  projectId?: string              // only set for project-scoped tags
}
