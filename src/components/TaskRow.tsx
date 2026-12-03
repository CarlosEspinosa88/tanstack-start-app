import type { KeyboardEvent } from 'react'

export type TaskRowTodo = {
  id: string
  title: string
  description: string | null
  done: boolean
  createdAt: Date
  dueDate: Date | null
  subtasks: {
    id: string
    todoId: string
    title: string
    done: boolean
    createdAt: Date
  }[]
}

type TaskRowProps = {
  todo: TaskRowTodo
  readOnly?: boolean
  isSelected: boolean
  isSelectionDisabled: boolean
  isEditing: boolean
  isPending: boolean
  editTitle: string
  editDescription: string
  editDueDate: string
  newSubtaskTitle: string
  editingSubtaskId: string | null
  editingSubtaskTitle: string
  pendingSubtaskIds: Set<string>
  onEditTitleChange: (title: string) => void
  onEditDescriptionChange: (description: string) => void
  onEditDueDateChange: (dueDate: string) => void
  onNewSubtaskTitleChange: (title: string) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onCreateSubtask: () => void
  onStartEditSubtask: (id: string, title: string) => void
  onEditSubtaskTitleChange: (title: string) => void
  onSaveEditSubtask: (id: string) => void
  onCancelEditSubtask: () => void
  onToggleSubtask: (id: string, done: boolean) => void
  onDeleteSubtask: (id: string) => void
  onToggle: () => void
  onSelect: () => void
  onDelete: () => void
}

export function TaskRow({
  todo,
  readOnly = false,
  isSelected,
  isSelectionDisabled,
  isEditing,
  isPending,
  editTitle,
  editDescription,
  editDueDate,
  newSubtaskTitle,
  editingSubtaskId,
  editingSubtaskTitle,
  pendingSubtaskIds,
  onEditTitleChange,
  onEditDescriptionChange,
  onEditDueDateChange,
  onNewSubtaskTitleChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onCreateSubtask,
  onStartEditSubtask,
  onEditSubtaskTitleChange,
  onSaveEditSubtask,
  onCancelEditSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onToggle,
  onSelect,
  onDelete,
}: TaskRowProps) {
  function handleEditKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      onSaveEdit()
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      onCancelEdit()
    }
  }

  function handleSubtaskEditKeyDown(event: KeyboardEvent<HTMLInputElement>, id: string) {
    if (event.key === 'Enter') {
      event.preventDefault()
      onSaveEditSubtask(id)
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      onCancelEditSubtask()
    }
  }

  const dueDateProgress = todo.dueDate
    ? getDueDateProgress(todo.createdAt, todo.dueDate, new Date())
    : null
  const isOverdue = Boolean(
    todo.dueDate &&
    !todo.done &&
    getUtcDay(new Date()) > getUtcDay(todo.dueDate),
  )
  const completedSubtaskCount = todo.subtasks.filter((subtask) => subtask.done).length

  return (
    <li className="task-item" aria-busy={isPending} data-todo-id={todo.id}>
      <div className="task-row">
      {!readOnly && (
        <input
          aria-label={`Select task: ${todo.title}`}
          checked={isSelected}
          className="task-select"
          disabled={isPending || isSelectionDisabled}
          onChange={onSelect}
          type="checkbox"
        />
      )}
      {readOnly ? (
        <span
          aria-label={todo.done ? 'Completed' : 'In progress'}
          className={todo.done ? 'task-check checked' : 'task-check'}
          role="img"
        >
          {todo.done ? '✓' : ''}
        </span>
      ) : (
        <button
          aria-label={`${todo.done ? 'Mark incomplete' : 'Mark complete'}: ${todo.title}`}
          className={todo.done ? 'task-check checked' : 'task-check'}
          disabled={isPending}
          onClick={onToggle}
          type="button"
        >
          {todo.done ? '✓' : ''}
        </button>
      )}
      {isEditing && !readOnly ? (
        <>
          <input
            autoFocus
            className="task-edit-input"
            aria-label={`Edit task: ${todo.title}`}
            maxLength={140}
            value={editTitle}
            onChange={(event) => onEditTitleChange(event.currentTarget.value)}
            onKeyDown={handleEditKeyDown}
          />
          <textarea
            aria-label={`Description for task: ${todo.title}`}
            className="task-description-edit"
            maxLength={2000}
            onChange={(event) => onEditDescriptionChange(event.currentTarget.value)}
            placeholder="Description (optional)"
            value={editDescription}
          />
          <input
            aria-label={`Due date for task: ${todo.title}`}
            className="task-due-date-input"
            onChange={(event) => onEditDueDateChange(event.currentTarget.value)}
            type="date"
            value={editDueDate}
          />
        </>
      ) : (
        <>
          <span className={todo.done ? 'task-title completed-title' : 'task-title'}>
            {todo.title}
          </span>
          {todo.description && (
            <span className="task-description">{todo.description}</span>
          )}
        </>
      )}
      <span className={todo.done ? 'status-pill completed-status' : 'status-pill open-status'}>
        <i />
        {todo.done ? 'Completed' : 'In progress'}
      </span>
      <time className="task-date" dateTime={todo.createdAt.toISOString()}>
        {new Date(todo.createdAt).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        })}
      </time>
      {todo.dueDate && dueDateProgress !== null && (
        <span className={`due-date-progress${isOverdue ? ' overdue' : ''}`}>
          <time dateTime={todo.dueDate.toISOString().slice(0, 10)}>
            {isOverdue ? 'Overdue' : 'Due'}{' '}
            {todo.dueDate.toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            })}
          </time>
          <span
            aria-label={`Time elapsed until due date: ${dueDateProgress}%`}
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={dueDateProgress}
            className="due-date-progress-track"
            role="progressbar"
          >
            <span style={{ width: `${dueDateProgress}%` }} />
          </span>
        </span>
      )}
      {!readOnly && isEditing ? (
        <span className="task-actions">
          <button
            disabled={!editTitle.trim() || isPending}
            onClick={onSaveEdit}
            type="button"
          >
            Save
          </button>
          <button disabled={isPending} onClick={onCancelEdit} type="button">
            Cancel
          </button>
        </span>
      ) : !readOnly ? (
        <span className="task-actions">
          <button disabled={isPending} onClick={onStartEdit} type="button">
            Edit
          </button>
          <button disabled={isPending} onClick={onDelete} type="button">
            Delete
          </button>
        </span>
      ) : null}
      </div>
      {(todo.subtasks.length > 0 || !readOnly) && (
        <div className="task-details">
          {todo.subtasks.length > 0 && (
            <>
              <p className="task-subtask-progress" role="status">
                {completedSubtaskCount}/{todo.subtasks.length} subtasks complete
              </p>
              <ul
                aria-label={`Subtasks for ${todo.title}`}
                className="task-subtask-list"
              >
                {todo.subtasks.map((subtask) => {
                  const subtaskPending = pendingSubtaskIds.has(subtask.id)
                  const editingSubtask = editingSubtaskId === subtask.id

                  return (
                    <li
                      aria-busy={subtaskPending}
                      className="task-subtask-row"
                      key={subtask.id}
                    >
                      {!readOnly && (
                        <input
                          aria-label={`${subtask.done ? 'Mark subtask incomplete' : 'Mark subtask complete'}: ${subtask.title}`}
                          checked={subtask.done}
                          disabled={subtaskPending}
                          onChange={() => onToggleSubtask(subtask.id, subtask.done)}
                          type="checkbox"
                        />
                      )}
                      {readOnly ? (
                        <span
                          aria-label={`${subtask.done ? 'Completed' : 'In progress'}: ${subtask.title}`}
                          className={subtask.done ? 'task-subtask-title completed-title' : 'task-subtask-title'}
                        >
                          {subtask.title}
                        </span>
                      ) : editingSubtask ? (
                        <>
                          <input
                            aria-label={`Edit subtask: ${subtask.title}`}
                            autoFocus
                            maxLength={140}
                            onChange={(event) => onEditSubtaskTitleChange(event.currentTarget.value)}
                            onKeyDown={(event) => handleSubtaskEditKeyDown(event, subtask.id)}
                            value={editingSubtaskTitle}
                          />
                          <span className="task-actions">
                            <button
                              disabled={!editingSubtaskTitle.trim() || subtaskPending}
                              onClick={() => onSaveEditSubtask(subtask.id)}
                              type="button"
                            >
                              Save
                            </button>
                            <button
                              aria-label={`Cancel edit subtask: ${subtask.title}`}
                              disabled={subtaskPending}
                              onClick={onCancelEditSubtask}
                              type="button"
                            >
                              Cancel
                            </button>
                          </span>
                        </>
                      ) : (
                        <>
                          <span className={subtask.done ? 'task-subtask-title completed-title' : 'task-subtask-title'}>
                            {subtask.title}
                          </span>
                          <span className="task-actions">
                            <button
                              aria-label={`Edit subtask: ${subtask.title}`}
                              disabled={subtaskPending}
                              onClick={() => onStartEditSubtask(subtask.id, subtask.title)}
                              type="button"
                            >
                              Edit
                            </button>
                            <button
                              aria-label={`Delete subtask: ${subtask.title}`}
                              disabled={subtaskPending}
                              onClick={() => onDeleteSubtask(subtask.id)}
                              type="button"
                            >
                              Delete
                            </button>
                          </span>
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          {!readOnly && (
            <form
              className="task-subtask-form"
              onSubmit={(event) => {
                event.preventDefault()
                onCreateSubtask()
              }}
            >
              <label className="visually-hidden" htmlFor={`new-subtask-${todo.id}`}>
                New subtask for {todo.title}
              </label>
              <input
                id={`new-subtask-${todo.id}`}
                maxLength={140}
                onChange={(event) => onNewSubtaskTitleChange(event.currentTarget.value)}
                placeholder="Add a subtask"
                value={newSubtaskTitle}
              />
              <button disabled={!newSubtaskTitle.trim() || isPending} type="submit">
                Add subtask
              </button>
            </form>
          )}
        </div>
      )}
    </li>
  )
}

function getUtcDay(date: Date) {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
}

export function getDueDateProgress(createdAt: Date, dueDate: Date, now: Date) {
  const start = getUtcDay(createdAt)
  const deadline = getUtcDay(dueDate)
  const current = getUtcDay(now)
  const duration = deadline - start

  if (duration <= 0) {
    return current >= deadline ? 100 : 0
  }

  return Math.max(0, Math.min(100, Math.round(((current - start) / duration) * 100)))
}
