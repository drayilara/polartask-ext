import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react"
import type { TaskStatus } from "~/utils/db"
import { motion } from "~/utils/designTokens"

type EditableColumnTitleProps = {
  projectId: string
  workspaceId: string
  status: TaskStatus
  currentName: string
  onUpdate: (status: TaskStatus, newName: string) => Promise<void>
  isAdmin?: boolean
}

export type EditableColumnTitleRef = {
  startEdit: () => void
}

export const EditableColumnTitle = forwardRef<EditableColumnTitleRef, EditableColumnTitleProps>(
  ({ projectId, workspaceId, status, currentName, onUpdate, isAdmin = false }, ref) => {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(currentName)
  const [isSaving, setIsSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Expose startEdit function to parent via ref (only works if admin)
  useImperativeHandle(ref, () => ({
    startEdit: () => {
      if (isAdmin) {
        setIsEditing(true)
      }
    }
  }))

  // Sync editValue when currentName changes (from real-time updates)
  useEffect(() => {
    if (!isEditing) {
      setEditValue(currentName)
    }
  }, [currentName, isEditing])

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleSave = async () => {
    const trimmedValue = editValue.trim()

    // Validation: prevent empty names
    if (!trimmedValue) {
      setEditValue(currentName)
      setIsEditing(false)
      return
    }

    // No change, just exit edit mode
    if (trimmedValue === currentName) {
      setIsEditing(false)
      return
    }

    // Max length validation
    if (trimmedValue.length > 50) {
      setEditValue(currentName)
      setIsEditing(false)
      return
    }

    setIsSaving(true)

    try {
      await onUpdate(status, trimmedValue)
      setIsEditing(false)
    } catch (error) {
      console.error("Failed to update column name:", error)
      // Revert on error
      setEditValue(currentName)
      setIsEditing(false)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    setEditValue(currentName)
    setIsEditing(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleSave()
    } else if (e.key === "Escape") {
      e.preventDefault()
      handleCancel()
    }
  }

  if (isEditing && isAdmin) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        disabled={isSaving}
        className="text-sm font-semibold text-slate-900 bg-indigo-50 border-2 border-indigo-400 rounded-lg px-2 py-1 outline-none w-full"
        style={{
          transition: `all ${motion.duration.d2} ${motion.easing.standard}`
        }}
        maxLength={50}
      />
    )
  }

  return <h3 className="text-sm font-semibold text-slate-900">{currentName}</h3>
})
