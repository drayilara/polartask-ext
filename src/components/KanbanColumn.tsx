// KanbanColumn.tsx
import { useDroppable } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import TaskCard from "./TaskCard"
import type { TaskDoc, TaskStatus } from "~/utils/db"

type KanbanColumnProps = {
  title: string
  status: TaskStatus
  tasks: TaskDoc[]
  onAddTask: (status: TaskStatus) => void
  onTaskClick: (task: TaskDoc) => void
  onDeleteTask: (task: TaskDoc) => void
  activeId: string | null
}

export default function KanbanColumn({
  title,
  status,
  tasks,
  onAddTask,
  onTaskClick,
  onDeleteTask,
  activeId
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: status
  })

  const taskIds = tasks.map((task) => task.id)

  return (
    <div
      ref={setNodeRef}
      className={`bg-gray-100 rounded-xl p-4 flex flex-col min-h-[400px] transition-all ${
        isOver ? "bg-purple-50 ring-4 ring-purple-500 shadow-lg" : ""
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-gray-900">{title}</h3>
          <span className="px-2 py-0.5 text-xs rounded-full bg-white text-gray-600">
            {tasks.length}
          </span>
        </div>

        <button
          onClick={() => onAddTask(status)}
          className="p-1 rounded hover:bg-gray-200 transition-colors"
          title="Add task"
        >
          <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 4v16m8-8H4"
            />
          </svg>
        </button>
      </div>

      {/* Tasks List */}
      <div className="flex-1 overflow-y-auto">
        {tasks.length === 0 ? (
          <div className="text-center text-gray-400 text-sm py-8">
            No tasks yet
          </div>
        ) : (
          <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onClick={() => onTaskClick(task)}
                  onDelete={onDeleteTask}
                />
              ))}
            </div>
          </SortableContext>
        )}
      </div>
    </div>
  )
}
