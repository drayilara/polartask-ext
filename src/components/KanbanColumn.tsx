// KanbanColumn.tsx
import { useState, useRef } from "react"
import { Pencil, Flag, Trash2, MoreHorizontal } from "lucide-react"
import TaskCard from "./TaskCard"
import { EditableColumnTitle, type EditableColumnTitleRef } from "./EditableColumnTitle"
import type { TaskDoc, TaskStatus } from "~/utils/db"
import { motion } from "~/utils/designTokens"
import { useShadowRoot } from "~/context/ShadowRootContext"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"

type DragState = {
  card: TaskDoc
  from: TaskStatus
  originIndex: number
  x: number
  y: number
  dx: number
  dy: number
  h: number
  over: TaskStatus
  overIndex: number
}

type KanbanColumnProps = {
  title: string
  status: TaskStatus
  tasks: TaskDoc[]
  projectId: string
  workspaceId: string
  isCompletionState?: boolean
  isAdmin?: boolean
  canReorder?: boolean
  isDragging?: boolean
  onAddTask: (status: TaskStatus) => void
  onTaskClick: (task: TaskDoc) => void
  onDeleteTask: (task: TaskDoc) => void
  onToggleComplete?: (task: TaskDoc) => void
  onUpdateColumnName: (status: TaskStatus, newName: string) => Promise<void>
  onToggleCompletion?: (status: TaskStatus) => Promise<void>
  onDeleteColumn?: (status: TaskStatus) => void
  colRef: (el: HTMLDivElement | null) => void
  setCardRef: (status: TaskStatus, id: string, el: HTMLDivElement | null) => void
  drag: DragState | null
  onStartDrag: (e: React.PointerEvent, card: TaskDoc, status: TaskStatus, index: number) => void
  highlightedTaskId?: string | null
  completionStatusIds: string[]
  inReadOnlyMode?: boolean
  onTriggerReadOnlyModal?: () => void
}

export default function KanbanColumn({
  title,
  status,
  tasks,
  projectId,
  workspaceId,
  isCompletionState = false,
  isAdmin = false,
  canReorder = false,
  isDragging = false,
  onAddTask,
  onTaskClick,
  onDeleteTask,
  onToggleComplete,
  onUpdateColumnName,
  onToggleCompletion,
  onDeleteColumn,
  colRef,
  setCardRef,
  drag,
  onStartDrag,
  highlightedTaskId,
  completionStatusIds,
  inReadOnlyMode,
  onTriggerReadOnlyModal
}: KanbanColumnProps) {
  const isOver = drag?.over === status
  const [showTooltip, setShowTooltip] = useState(false)
  const [showCompletionTooltip, setShowCompletionTooltip] = useState(false)
  const editTitleRef = useRef<EditableColumnTitleRef>(null)
  const shadowRoot = useShadowRoot()

  return (
    <div
      ref={colRef}
      className="w-[380px] flex-shrink-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-elev-1 flex flex-col min-h-[400px]"
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="group flex items-center gap-2">
          {/* Drag Handle Icon - Only shown for admins */}
          {canReorder && (
            <svg
              className="h-4 w-4 text-slate-400 cursor-grab active:cursor-grabbing flex-shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-label="Drag handle"
            >
              <path d="M7 4.75A1.75 1.75 0 1 1 3.5 4.75 1.75 1.75 0 0 1 7 4.75Zm9.25 0A1.75 1.75 0 1 1 14.5 3 1.75 1.75 0 0 1 16.25 4.75ZM7 10a1.75 1.75 0 1 1-3.5 0A1.75 1.75 0 0 1 7 10Zm9.25 0A1.75 1.75 0 1 1 14.5 8.25 1.75 1.75 0 0 1 16.25 10ZM7 15.25A1.75 1.75 0 1 1 3.5 15.25 1.75 1.75 0 0 1 7 15.25Zm9.25 0A1.75 1.75 0 1 1 14.5 13.5a1.75 1.75 0 0 1 1.75 1.75Z" />
            </svg>
          )}
          <EditableColumnTitle
            ref={editTitleRef}
            projectId={projectId}
            workspaceId={workspaceId}
            status={status}
            currentName={title}
            onUpdate={onUpdateColumnName}
            isAdmin={isAdmin}
          />
          <span className="px-2 py-0.5 text-[11px] rounded-full bg-slate-100 text-slate-600 ring-1 ring-slate-200">
            {tasks.length}
          </span>
          {isCompletionState && (
            <div
              className="relative"
              onMouseEnter={() => setShowCompletionTooltip(true)}
              onMouseLeave={() => setShowCompletionTooltip(false)}
            >
              {/* Custom tooltip */}
              {showCompletionTooltip && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 px-3 py-1.5 bg-slate-900 text-white text-xs rounded-lg shadow-lg whitespace-nowrap animate-[fade-in_150ms_ease-out] z-[200]">
                  This column marks tasks as completed.
                  {/* Arrow pointer */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 -mb-px">
                    <div className="border-4 border-transparent border-b-slate-900" />
                  </div>
                </div>
              )}

              <span className="px-2 py-0.5 text-[11px] rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                Complete
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Column Options Menu (Admin only) */}
          {isAdmin && (
            <div className="relative">
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="p-1.5 rounded-lg hover:bg-slate-50 transition-colors duration-d1 cursor-pointer outline-none"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="w-4 h-4 text-slate-500" />
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  className="w-48"
                  container={shadowRoot?.querySelector('#pt-shadow-app') as HTMLElement}
                >
                  {/* Rename */}
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation()
                      // Wait for dropdown to close before starting edit
                      setTimeout(() => {
                        editTitleRef.current?.startEdit()
                      }, 250)
                    }}
                    className="cursor-pointer"
                  >
                    <Pencil className="w-4 h-4 mr-2" />
                    Rename
                  </DropdownMenuItem>

                  {/* Toggle Completion State */}
                  {onToggleCompletion && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleCompletion(status)
                      }}
                      className="cursor-pointer"
                    >
                      <Flag className={`w-4 h-4 mr-2 ${isCompletionState ? "fill-current text-emerald-600" : ""}`} />
                      {isCompletionState ? "Remove complete status" : "Set as complete column"}
                    </DropdownMenuItem>
                  )}

                  {/* Delete Column */}
                  {onDeleteColumn && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteColumn(status)
                      }}
                      className="text-rose-600 focus:text-rose-600 focus:bg-rose-50 data-[highlighted]:bg-rose-50 data-[highlighted]:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Column
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* Add Task Button */}
          <div
            className="relative"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            {/* Custom tooltip */}
            {showTooltip && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 px-3 py-1.5 bg-slate-900 text-white text-xs rounded-lg shadow-lg whitespace-nowrap animate-[fade-in_150ms_ease-out] z-[200]">
                Add task
                {/* Arrow pointer */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 -mb-px">
                  <div className="border-4 border-transparent border-b-slate-900" />
                </div>
              </div>
            )}

            <button
              onClick={() => onAddTask(status)}
              className="p-1.5 rounded-lg hover:bg-slate-50 active:scale-[0.98] transition-all duration-d1 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              aria-label={`Add task to ${title}`}
            >
              <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 4v16m8-8H4"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Tasks List */}
      <div className="flex-1 overflow-y-auto">
        {tasks.length === 0 ? (
          <div className="h-[200px] grid place-items-center text-sm text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            No tasks yet
          </div>
        ) : (
          <div className="space-y-2">
            {tasks.map((task, idx) => {
              const isDraggedCard = drag && drag.card.id === task.id && drag.from === status
              const shouldShowPlaceholder = isOver && drag && drag.overIndex === idx

              return (
                <div key={task.id}>
                  {/* Placeholder before this card */}
                  {shouldShowPlaceholder && (
                    <div
                      className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40 mb-2"
                      style={{ height: drag.h || 72 }}
                    />
                  )}

                  {/* Actual card (hidden if being dragged) */}
                  {!isDraggedCard && (
                    <TaskCard
                      task={task}
                      onClick={() => onTaskClick(task)}
                      onDelete={onDeleteTask}
                      onToggleComplete={completionStatusIds.length > 0 ? onToggleComplete : undefined}
                      onPointerDown={(e) => onStartDrag(e, task, status, idx)}
                      cardRef={(el) => setCardRef(status, task.id, el)}
                      isDragging={false}
                      highlighted={highlightedTaskId === task.id}
                      isComplete={completionStatusIds.includes(task.status)}
                      inReadOnlyMode={inReadOnlyMode}
                      onTriggerReadOnlyModal={onTriggerReadOnlyModal}
                    />
                  )}
                </div>
              )
            })}

            {/* Placeholder at end of list */}
            {isOver && drag && drag.overIndex === tasks.length && (
              <div
                className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/40"
                style={{ height: drag.h || 72 }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
