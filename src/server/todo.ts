import { createServerFn } from '@tanstack/react-start'
import { redirect } from '@tanstack/react-router'
import { z } from 'zod'
import { dashboardSearchSchema } from '../lib/dashboard-data'
import {
  createBoardTodo,
  createBoardSubtask,
  deleteBoardSubtask,
  deleteBoardTodos,
  deleteBoardTodo,
  getTodoDashboardData,
  updateBoardTodos,
  updateBoardSubtask,
  updateBoardTodo,
} from './todo-operations'
import { createTodoRepository } from './todo-prisma-repository'
import {
  CreateTodoInput,
  CreateSubtaskInput,
  DeleteSubtaskInput,
  DeleteTodosInput,
  DeleteTodoInput,
  TodoListInput,
  UpdateTodosInput,
  UpdateSubtaskInput,
  UpdateTodoInput,
} from './todo.validation'
import {
  InviteToBoardInput,
  RespondToBoardInvitationInput,
  RevokeBoardShareInput,
  ChangeBoardShareRoleInput,
  BoardShareLifecycleInput,
} from './board-sharing.validation'
import {
  cancelBoardInvitation,
  changeBoardShareRole,
  getBoardSharingData,
  ensureBoardViewAccess,
  inviteToBoard,
  leaveBoardShare,
  respondToBoardInvitation,
  revokeBoardShare,
} from './board-sharing'
import { createBoardSharingRepository } from './board-sharing-prisma-repository'

async function getRequestUser() {
  const [{ getRequest }, { getUserFromRequest }] = await Promise.all([
    import('@tanstack/react-start/server'),
    import('./auth'),
  ])

  return getUserFromRequest(getRequest())
}

async function requireRequestUser() {
  const user = await getRequestUser()

  if (!user) {
    throw new Error('Unauthorized')
  }

  return user
}

export const loadDashboard = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      search: dashboardSearchSchema,
      route: z.enum(['/', '/tasks']),
    }),
  )
  .handler(async ({ data }) => {
    const user = await getRequestUser()

    if (!user) {
      throw redirect({ to: '/login', search: { error: undefined } })
    }

    const boardOwnerId = data.search.board ?? user.id
    const { prisma } = await import('./db')
    const [dashboard, sharing] = await Promise.all([
      (async () => {
        await ensureBoardViewAccess(
          createBoardSharingRepository(prisma),
          boardOwnerId,
          user.id,
        )

        return getTodoDashboardData(
          createTodoRepository(prisma),
          boardOwnerId,
          {
            page: data.search.page,
            status: data.search.status,
            search: data.search.search,
            period: data.search.period,
            dueDate: data.search.dueDate,
            month:
              data.search.month ?? data.search.dueDate?.slice(0, 7),
          },
        )
      })(),
      getBoardSharingData(createBoardSharingRepository(prisma), user.id),
    ])

    if (dashboard.pagination.page !== data.search.page) {
      throw redirect({
        to: data.route,
        search: { ...data.search, page: dashboard.pagination.page },
      })
    }

    return { user, dashboard, sharing }
  })

export const getCurrentUser = createServerFn({ method: 'GET' }).handler(
  getRequestUser,
)

export const getTodoDashboard = createServerFn({ method: 'GET' })
  .validator(TodoListInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    const boardOwnerId = data.boardOwnerId ?? user.id

    await ensureBoardViewAccess(
      createBoardSharingRepository(prisma),
      boardOwnerId,
      user.id,
    )

    const { boardOwnerId: _boardOwnerId, ...options } = data
    return getTodoDashboardData(
      createTodoRepository(prisma),
      boardOwnerId,
      options,
    )
  })

export const getBoardSharing = createServerFn({ method: 'GET' }).handler(
  async () => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return getBoardSharingData(createBoardSharingRepository(prisma), user.id)
  },
)

export const inviteToBoardAction = createServerFn({ method: 'POST' })
  .validator(InviteToBoardInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return inviteToBoard(
      createBoardSharingRepository(prisma),
      user.id,
      data.email,
      data.role,
    )
  })

export const respondToBoardInvitationAction = createServerFn({
  method: 'POST',
})
  .validator(RespondToBoardInvitationInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return respondToBoardInvitation(
      createBoardSharingRepository(prisma),
      user.id,
      data.id,
      data.status,
    )
  })

export const revokeBoardShareAction = createServerFn({ method: 'POST' })
  .validator(RevokeBoardShareInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return revokeBoardShare(
      createBoardSharingRepository(prisma),
      user.id,
      data.id,
    )
  })

export const changeBoardShareRoleAction = createServerFn({ method: 'POST' })
  .validator(ChangeBoardShareRoleInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return changeBoardShareRole(
      createBoardSharingRepository(prisma),
      user.id,
      data.id,
      data.role,
    )
  })

export const cancelBoardInvitationAction = createServerFn({ method: 'POST' })
  .validator(BoardShareLifecycleInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return cancelBoardInvitation(
      createBoardSharingRepository(prisma),
      user.id,
      data.id,
    )
  })

export const leaveBoardShareAction = createServerFn({ method: 'POST' })
  .validator(BoardShareLifecycleInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return leaveBoardShare(
      createBoardSharingRepository(prisma),
      user.id,
      data.id,
    )
  })

export const createTodo = createServerFn({ method: 'POST' })
  .validator(CreateTodoInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return createBoardTodo(
      createTodoRepository(prisma),
      user.id,
      data.boardOwnerId ?? user.id,
      data.title,
      data.dueDate ? new Date(`${data.dueDate}T00:00:00.000Z`) : undefined,
      data.description || undefined,
    )
  })

export const updateTodo = createServerFn({ method: 'POST' })
  .validator(UpdateTodoInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    const {
      dueDate: dueDateInput,
      description: descriptionInput,
      boardOwnerId,
      ...fields
    } = data
    const dueDate = typeof dueDateInput === 'string'
      ? new Date(`${dueDateInput}T00:00:00.000Z`)
      : dueDateInput
    const description = typeof descriptionInput === 'string'
      ? descriptionInput || null
      : descriptionInput
    return updateBoardTodo(
      createTodoRepository(prisma),
      user.id,
      boardOwnerId ?? user.id,
      { ...fields, dueDate, description },
    )
  })

export const createSubtask = createServerFn({ method: 'POST' })
  .validator(CreateSubtaskInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return createBoardSubtask(
      createTodoRepository(prisma),
      user.id,
      data.boardOwnerId ?? user.id,
      data.todoId,
      data.title,
    )
  })

export const updateSubtask = createServerFn({ method: 'POST' })
  .validator(UpdateSubtaskInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    const { boardOwnerId, ...input } = data
    return updateBoardSubtask(
      createTodoRepository(prisma),
      user.id,
      boardOwnerId ?? user.id,
      input,
    )
  })

export const deleteSubtask = createServerFn({ method: 'POST' })
  .validator(DeleteSubtaskInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return deleteBoardSubtask(
      createTodoRepository(prisma),
      user.id,
      data.boardOwnerId ?? user.id,
      data.todoId,
      data.id,
    )
  })

export const deleteTodo = createServerFn({ method: 'POST' })
  .validator(DeleteTodoInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return deleteBoardTodo(
      createTodoRepository(prisma),
      user.id,
      data.boardOwnerId ?? user.id,
      data.id,
    )
  })

export const updateTodos = createServerFn({ method: 'POST' })
  .validator(UpdateTodosInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    const { boardOwnerId, ...fields } = data
    return updateBoardTodos(
      createTodoRepository(prisma),
      user.id,
      boardOwnerId ?? user.id,
      fields.ids,
      fields.done,
    )
  })

export const deleteTodos = createServerFn({ method: 'POST' })
  .validator(DeleteTodosInput)
  .handler(async ({ data }) => {
    const user = await requireRequestUser()
    const { prisma } = await import('./db')
    return deleteBoardTodos(
      createTodoRepository(prisma),
      user.id,
      data.boardOwnerId ?? user.id,
      data.ids,
    )
  })