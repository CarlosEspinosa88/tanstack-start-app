import { buildTodoActivity, getUtcActivityRange } from './dashboard'
import { monthRange } from '../lib/calendar'

export type TodoRecord = {
  id: string
  title: string
  description: string | null
  done: boolean
  createdAt: Date
  dueDate: Date | null
  userId: string
  subtasks: SubtaskRecord[]
}

export type SubtaskRecord = {
  id: string
  todoId: string
  title: string
  done: boolean
  createdAt: Date
}

export type TodoWhere = {
  userId: string
  done?: boolean
  title?: { contains: string }
  dueDate?: Date
}

export type TodoListOptions = {
  page: number
  status: 'all' | 'open' | 'completed'
  search: string
  period?: '7d' | '30d'
  dueDate?: string
  month?: string
}

export type TodoRepository = {
  count(where: TodoWhere): Promise<number>
  findSummary(userId: string): Promise<{
    allCount: number
    openCount: number
    completedCount: number
  }>
  findPage(args: {
    where: TodoWhere
    skip: number
    take: number
  }): Promise<TodoRecord[]>
  findActivityDates(args: {
    userId: string
    startDate: Date
    exclusiveEndDate: Date
  }): Promise<Date[]>
  findDueDateCounts(args: {
    userId: string
    start: Date
    end: Date
  }): Promise<{ date: string; count: number }[]>
  create(args: {
    title: string
    description?: string
    dueDate?: Date
    actorId: string
    boardOwnerId: string
  }): Promise<TodoRecord>
  updateOnBoard(args: {
    id: string
    actorId: string
    boardOwnerId: string
    title?: string
    description?: string | null
    done?: boolean
    dueDate?: Date | null
  }): Promise<TodoRecord | null>
  deleteFromBoard(args: {
    id: string
    actorId: string
    boardOwnerId: string
  }): Promise<boolean>
  updateManyOnBoard(args: {
    ids: string[]
    actorId: string
    boardOwnerId: string
    done: boolean
  }): Promise<number>
  deleteManyFromBoard(args: {
    ids: string[]
    actorId: string
    boardOwnerId: string
  }): Promise<number>
  createSubtask(args: {
    todoId: string
    title: string
    actorId: string
    boardOwnerId: string
  }): Promise<SubtaskRecord | null>
  updateSubtask(args: {
    id: string
    todoId: string
    actorId: string
    boardOwnerId: string
    title?: string
    done?: boolean
  }): Promise<SubtaskRecord | null>
  deleteSubtask(args: {
    id: string
    todoId: string
    actorId: string
    boardOwnerId: string
  }): Promise<boolean>
}

const pageSize = 20

export async function getTodoDashboardData(
  repository: TodoRepository,
  userId: string,
  options: TodoListOptions,
  now = new Date(),
) {
  const where: TodoWhere = {
    userId,
    ...(options.status === 'open' ? { done: false } : {}),
    ...(options.status === 'completed' ? { done: true } : {}),
    ...(options.search ? { title: { contains: options.search } } : {}),
    ...(options.dueDate ? { dueDate: new Date(`${options.dueDate}T00:00:00.000Z`) } : {}),
  }
  const month = options.month ?? options.dueDate?.slice(0, 7) ?? now.toISOString().slice(0, 7)
  const { start, end } = monthRange(month)
  const activityDayCount = options.period === '30d' ? 30 : 7
  const activityRange = getUtcActivityRange(now, activityDayCount)
  const [total, summary, activityDates, dueDateCounts] =
    await Promise.all([
      repository.count(where),
      repository.findSummary(userId),
      repository.findActivityDates({
        userId,
        startDate: activityRange.startDate,
        exclusiveEndDate: activityRange.exclusiveEndDate,
      }),
      repository.findDueDateCounts({ userId, start, end }),
    ])
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(options.page, pageCount)
  const todos = await repository.findPage({
    where,
    skip: (page - 1) * pageSize,
    take: pageSize,
  })

  return {
    todos,
    summary,
    activity: buildTodoActivity(activityDates, now, activityDayCount),
    calendar: { month, dueDateCounts },
    pagination: { page, pageSize, total, pageCount },
  }
}

export async function createBoardTodo(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  title: string,
  dueDate?: Date,
  description?: string,
) {
  return repository.create({ title, description, dueDate, actorId, boardOwnerId })
}

export async function updateBoardTodo(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  input: {
    id: string
    title?: string
    description?: string | null
    done?: boolean
    dueDate?: Date | null
  },
) {
  const todo = await repository.updateOnBoard({ ...input, actorId, boardOwnerId })

  if (!todo) {
    throw new Error('Todo not found')
  }

  return todo
}

export async function deleteBoardTodo(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  id: string,
) {
  const deleted = await repository.deleteFromBoard({ id, actorId, boardOwnerId })

  if (!deleted) {
    throw new Error('Todo not found')
  }
}

export function updateBoardTodos(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  ids: string[],
  done: boolean,
) {
  return repository.updateManyOnBoard({ ids, actorId, boardOwnerId, done })
}

export function deleteBoardTodos(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  ids: string[],
) {
  return repository.deleteManyFromBoard({ ids, actorId, boardOwnerId })
}

export async function createBoardSubtask(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  todoId: string,
  title: string,
) {
  const subtask = await repository.createSubtask({
    todoId,
    title,
    actorId,
    boardOwnerId,
  })

  if (!subtask) {
    throw new Error('Todo not found')
  }

  return subtask
}

export async function updateBoardSubtask(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  input: {
    id: string
    todoId: string
    title?: string
    done?: boolean
  },
) {
  const subtask = await repository.updateSubtask({
    ...input,
    actorId,
    boardOwnerId,
  })

  if (!subtask) {
    throw new Error('Subtask not found')
  }

  return subtask
}

export async function deleteBoardSubtask(
  repository: TodoRepository,
  actorId: string,
  boardOwnerId: string,
  todoId: string,
  id: string,
) {
  const deleted = await repository.deleteSubtask({
    id,
    todoId,
    actorId,
    boardOwnerId,
  })

  if (!deleted) {
    throw new Error('Subtask not found')
  }
}
