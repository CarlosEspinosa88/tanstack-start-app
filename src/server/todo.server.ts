import { createServerFn } from '@tanstack/react-start'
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

export const getCurrentUser = createServerFn({ method: 'GET' }).handler(
  getRequestUser,
)

export const getTodoDashboard = createServerFn({ method: 'GET' })
  .inputValidator(TodoListInput)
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
  .inputValidator(InviteToBoardInput)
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
  .inputValidator(RespondToBoardInvitationInput)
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
  .inputValidator(RevokeBoardShareInput)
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
  .inputValidator(ChangeBoardShareRoleInput)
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
  .inputValidator(BoardShareLifecycleInput)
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
  .inputValidator(BoardShareLifecycleInput)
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
  .inputValidator(CreateTodoInput)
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
  .inputValidator(UpdateTodoInput)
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
  .inputValidator(CreateSubtaskInput)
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
  .inputValidator(UpdateSubtaskInput)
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
  .inputValidator(DeleteSubtaskInput)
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
  .inputValidator(DeleteTodoInput)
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
  .inputValidator(UpdateTodosInput)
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
  .inputValidator(DeleteTodosInput)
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