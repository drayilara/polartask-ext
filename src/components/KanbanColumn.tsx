// KanbanColumn.tsx
import TaskCard from "./TaskCard"
import type { TaskDoc, TaskStatus } from "~/utils/db"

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
  onAddTask: (status: TaskStatus) => void
  onTaskClick: (task: TaskDoc) => void
  onDeleteTask: (task: TaskDoc) => void
  onToggleComplete?: (task: TaskDoc) => void
  colRef: (el: HTMLDivElement | null) => void
  setCardRef: (status: TaskStatus, id: string, el: HTMLDivElement | null) => void
  drag: DragState | null
  onStartDrag: (e: React.PointerEvent, card: TaskDoc, status: TaskStatus, index: number) => void
}

export default function KanbanColumn({
  title,
  status,
  tasks,
  onAddTask,
  onTaskClick,
  onDeleteTask,
  onToggleComplete,
  colRef,
  setCardRef,
  drag,
  onStartDrag
}: KanbanColumnProps) {
  const isOver = drag?.over === status

  return (
    <div
      ref={colRef}
      className={`rounded-2xl border border-slate-200 bg-white p-3 shadow-elev-1 flex flex-col min-h-[400px] transition-all duration-d2 ease-standard ${
        isOver ? "bg-indigo-50 ring-2 ring-indigo-300/60 shadow-elev-2" : ""
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <span className="px-2 py-0.5 text-[11px] rounded-full bg-slate-100 text-slate-600 ring-1 ring-slate-200">
            {tasks.length}
          </span>
        </div>

        <button
          onClick={() => onAddTask(status)}
          className="p-1.5 rounded-lg hover:bg-slate-50 active:scale-[0.98] transition-all duration-d1 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          title="Add task"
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
                      onToggleComplete={onToggleComplete}
                      onPointerDown={(e) => onStartDrag(e, task, status, idx)}
                      cardRef={(el) => setCardRef(status, task.id, el)}
                      isDragging={false}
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
