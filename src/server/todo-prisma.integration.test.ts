import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../generated/client'
import {
  createBoardSubtask,
  createBoardTodo,
  deleteBoardSubtask,
  deleteBoardTodo,
  deleteBoardTodos,
  getTodoDashboardData,
  updateBoardTodo,
  updateBoardTodos,
  updateBoardSubtask,
} from './todo-operations'
import { createTodoRepository } from './todo-prisma-repository'
import {
  cancelBoardInvitation,
  changeBoardShareRole,
  inviteToBoard,
  leaveBoardShare,
  respondToBoardInvitation,
  revokeBoardShare,
} from './board-sharing'
import { createBoardSharingRepository } from './board-sharing-prisma-repository'

const databaseUrl = process.env.TEST_DATABASE_URL

function createTestPrismaClient() {
  if (!databaseUrl) {
    throw new Error('TEST_DATABASE_URL must be set')
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  })
}

test(
  'Prisma-backed todo workflows persist changes and enforce owner scoping',
  { skip: !databaseUrl },
  async () => {
    if (!databaseUrl) {
      return
    }

    const prisma = createTestPrismaClient()
    const userIds: string[] = []

    try {
      const suffix = randomUUID()
      const firstUser = await prisma.user.create({
        data: {
          email: `test-a-${suffix}@todo.dev`,
          googleId: `test-a-${suffix}`,
        },
      })
      userIds.push(firstUser.id)
      const secondUser = await prisma.user.create({
        data: {
          email: `test-b-${suffix}@todo.dev`,
          googleId: `test-b-${suffix}`,
        },
      })
      userIds.push(secondUser.id)
      const editor = await prisma.user.create({
        data: {
          email: `test-editor-${suffix}@todo.dev`,
          googleId: `test-editor-${suffix}`,
        },
      })
      userIds.push(editor.id)
      const viewer = await prisma.user.create({
        data: {
          email: `test-viewer-${suffix}@todo.dev`,
          googleId: `test-viewer-${suffix}`,
        },
      })
      userIds.push(viewer.id)
      await prisma.boardShare.createMany({
        data: [
          {
            ownerId: firstUser.id,
            recipientId: editor.id,
            status: 'ACCEPTED',
            role: 'EDITOR',
          },
          {
            ownerId: firstUser.id,
            recipientId: viewer.id,
            status: 'ACCEPTED',
            role: 'VIEWER',
          },
          {
            ownerId: firstUser.id,
            recipientId: secondUser.id,
            status: 'PENDING',
            role: 'EDITOR',
          },
        ],
      })

      const repository = createTodoRepository(prisma)
      await prisma.todo.createMany({
        data: [
          ...Array.from({ length: 21 }, (_, index) => ({
            title: `Date filter ${index}`, userId: firstUser.id,
            dueDate: new Date('2024-02-29T00:00:00.000Z'),
          })),
          { title: 'No date', userId: firstUser.id },
          { title: 'Next day', userId: firstUser.id, dueDate: new Date('2024-03-01T00:00:00.000Z') },
          { title: 'Other board', userId: secondUser.id, dueDate: new Date('2024-02-29T00:00:00.000Z') },
        ],
      })
      const datePage = await getTodoDashboardData(repository, firstUser.id, {
        page: 2, status: 'all', search: 'Date filter', dueDate: '2024-02-29', month: '2024-02',
      })
      assert.equal(datePage.pagination.total, 21)
      assert.equal(datePage.todos.length, 1)
      assert.deepEqual(datePage.calendar.dueDateCounts, [{ date: '2024-02-29', count: 21 }])
      const unfiltered = await getTodoDashboardData(repository, firstUser.id, {
        page: 1, status: 'all', search: 'No date', month: '2024-02',
      })
      assert.equal(unfiltered.todos.length, 1)
      await prisma.todo.deleteMany({ where: { userId: { in: [firstUser.id, secondUser.id] } } })
      const dueDate = new Date('2026-12-01T00:00:00.000Z')
      const todo = await createBoardTodo(
        repository,
        firstUser.id,
        firstUser.id,
        'Integration task',
        dueDate,
      )
      assert.equal(todo.dueDate?.toISOString(), dueDate.toISOString())
      await updateBoardTodo(repository, firstUser.id, firstUser.id, {
        id: todo.id,
        title: 'Updated integration task',
        done: true,
        dueDate: null,
      })

      const dashboard = await getTodoDashboardData(
        repository,
        firstUser.id,
        { page: 1, status: 'completed', search: 'Updated' },
        new Date(Date.now() + 24 * 60 * 60 * 1000),
      )
      assert.equal(dashboard.pagination.total, 1)
      assert.equal(dashboard.todos[0]?.id, todo.id)
      assert.equal(dashboard.todos[0]?.title, 'Updated integration task')
      assert.equal(dashboard.todos[0]?.dueDate, null)
      assert.equal(dashboard.summary.allCount, 1)
      assert.equal(dashboard.summary.completedCount, 1)

      await assert.rejects(
        updateBoardTodo(repository, secondUser.id, firstUser.id, {
          id: todo.id,
          done: false,
        }),
        { message: 'Todo not found' },
      )
      await assert.rejects(
        deleteBoardTodo(repository, secondUser.id, firstUser.id, todo.id),
        { message: 'Todo not found' },
      )
      assert.equal(await prisma.todo.count({ where: { id: todo.id } }), 1)

      const editorTodo = await createBoardTodo(
        repository,
        editor.id,
        firstUser.id,
        'Editor-created task',
      )
      assert.equal(editorTodo.userId, firstUser.id)
      await updateBoardTodo(repository, editor.id, firstUser.id, {
        id: editorTodo.id,
        description: 'Break the work into clear steps.',
      })
      const editorSubtask = await createBoardSubtask(
        repository,
        editor.id,
        firstUser.id,
        editorTodo.id,
        'Prepare the first step',
      )
      const deletableSubtask = await createBoardSubtask(
        repository,
        editor.id,
        firstUser.id,
        editorTodo.id,
        'Temporary step',
      )
      await updateBoardSubtask(repository, editor.id, firstUser.id, {
        id: editorSubtask.id,
        todoId: editorTodo.id,
        title: 'Prepare the outline',
        done: true,
      })
      await deleteBoardSubtask(
        repository,
        editor.id,
        firstUser.id,
        editorTodo.id,
        deletableSubtask.id,
      )
      assert.equal(
        await prisma.subtask.count({ where: { id: deletableSubtask.id } }),
        0,
      )
      const persistedEditorTodo = await prisma.todo.findUniqueOrThrow({
        where: { id: editorTodo.id },
        include: { subtasks: true },
      })
      assert.equal(persistedEditorTodo.description, 'Break the work into clear steps.')
      assert.equal(persistedEditorTodo.done, false)
      assert.equal(persistedEditorTodo.subtasks[0]?.title, 'Prepare the outline')
      assert.equal(persistedEditorTodo.subtasks[0]?.done, true)
      assert.equal(
        await prisma.todo.count({
          where: {
            id: editorTodo.id,
            userId: firstUser.id,
            user: {
              is: {
                ownedBoardShares: {
                  some: {
                    recipientId: editor.id,
                    status: 'ACCEPTED',
                    role: 'EDITOR',
                  },
                },
              },
            },
          },
        }),
        1,
      )
      await updateBoardTodo(repository, editor.id, firstUser.id, {
        id: editorTodo.id,
        title: 'Edited by collaborator',
      })
      assert.equal(
        (await prisma.todo.findUniqueOrThrow({ where: { id: editorTodo.id } }))
          .title,
        'Edited by collaborator',
      )
      const bulkEditorTodo = await createBoardTodo(
        repository,
        editor.id,
        firstUser.id,
        'Bulk editor task',
      )
      assert.equal(
        await updateBoardTodos(
          repository,
          editor.id,
          firstUser.id,
          [bulkEditorTodo.id],
          true,
        ),
        1,
      )
      assert.equal(
        await deleteBoardTodos(repository, editor.id, firstUser.id, [bulkEditorTodo.id]),
        1,
      )

      const protectedTodo = await createBoardTodo(
        repository,
        firstUser.id,
        firstUser.id,
        'Viewer-protected task',
      )
      await assert.rejects(
        createBoardTodo(
          repository,
          viewer.id,
          firstUser.id,
          'Viewer-created task',
        ),
        { message: 'Board not found' },
      )
      await assert.rejects(
        createBoardSubtask(
          repository,
          viewer.id,
          firstUser.id,
          editorTodo.id,
          'Viewer-created subtask',
        ),
        { message: 'Todo not found' },
      )
      await assert.rejects(
        updateBoardSubtask(repository, viewer.id, firstUser.id, {
          id: editorSubtask.id,
          todoId: editorTodo.id,
          done: false,
        }),
        { message: 'Subtask not found' },
      )
      await assert.rejects(
        updateBoardSubtask(repository, secondUser.id, firstUser.id, {
          id: editorSubtask.id,
          todoId: editorTodo.id,
          done: false,
        }),
        { message: 'Subtask not found' },
      )
      await assert.rejects(
        updateBoardTodo(repository, viewer.id, firstUser.id, {
          id: protectedTodo.id,
          done: true,
        }),
        { message: 'Todo not found' },
      )
      await assert.rejects(
        deleteBoardTodo(repository, viewer.id, firstUser.id, protectedTodo.id),
        { message: 'Todo not found' },
      )
      assert.equal(
        await updateBoardTodos(
          repository,
          viewer.id,
          firstUser.id,
          [protectedTodo.id],
          true,
        ),
        0,
      )
      assert.equal(
        await deleteBoardTodos(repository, secondUser.id, firstUser.id, [
          protectedTodo.id,
        ]),
        0,
      )
      assert.equal(
        (await prisma.todo.findUniqueOrThrow({ where: { id: protectedTodo.id } }))
          .done,
        false,
      )

      const revokedTodo = await createBoardTodo(
        repository,
        firstUser.id,
        firstUser.id,
        'Revoked collaborator task',
      )
      await prisma.boardShare.updateMany({
        where: {
          ownerId: firstUser.id,
          recipientId: editor.id,
          status: 'ACCEPTED',
        },
        data: { status: 'REVOKED' },
      })
      await assert.rejects(
        createBoardTodo(
          repository,
          editor.id,
          firstUser.id,
          'Revoked collaborator create',
        ),
        { message: 'Board not found' },
      )
      await assert.rejects(
        updateBoardTodo(repository, editor.id, firstUser.id, {
          id: revokedTodo.id,
          done: true,
        }),
        { message: 'Todo not found' },
      )
      await assert.rejects(
        deleteBoardTodo(repository, editor.id, firstUser.id, revokedTodo.id),
        { message: 'Todo not found' },
      )
      assert.equal(
        await updateBoardTodos(
          repository,
          editor.id,
          firstUser.id,
          [revokedTodo.id],
          true,
        ),
        0,
      )
      assert.equal(
        await deleteBoardTodos(
          repository,
          editor.id,
          firstUser.id,
          [revokedTodo.id],
        ),
        0,
      )
      assert.equal(
        (await prisma.todo.findUniqueOrThrow({ where: { id: revokedTodo.id } }))
          .done,
        false,
      )
      await assert.rejects(
        updateBoardSubtask(repository, editor.id, firstUser.id, {
          id: editorSubtask.id,
          todoId: editorTodo.id,
          done: false,
        }),
        { message: 'Subtask not found' },
      )
      await deleteBoardTodo(repository, firstUser.id, firstUser.id, editorTodo.id)
      assert.equal(
        await prisma.subtask.count({ where: { todoId: editorTodo.id } }),
        0,
      )

      const bulkTodo = await createBoardTodo(
        repository,
        firstUser.id,
        firstUser.id,
        'Bulk integration task',
      )
      const secondUserTodo = await createBoardTodo(
        repository,
        secondUser.id,
        secondUser.id,
        'Other user bulk task',
      )
      assert.equal(
        await repository.updateManyOnBoard({
          ids: [bulkTodo.id, secondUserTodo.id],
          actorId: firstUser.id,
          boardOwnerId: firstUser.id,
          done: true,
        }),
        1,
      )
      assert.equal(
        (await prisma.todo.findUniqueOrThrow({ where: { id: bulkTodo.id } })).done,
        true,
      )
      assert.equal(
        (await prisma.todo.findUniqueOrThrow({ where: { id: secondUserTodo.id } }))
          .done,
        false,
      )
      assert.equal(
        await repository.deleteManyFromBoard({
          ids: [bulkTodo.id, secondUserTodo.id],
          actorId: firstUser.id,
          boardOwnerId: firstUser.id,
        }),
        1,
      )
      assert.equal(await prisma.todo.count({ where: { id: bulkTodo.id } }), 0)
      assert.equal(await prisma.todo.count({ where: { id: secondUserTodo.id } }), 1)

      await deleteBoardTodo(repository, firstUser.id, firstUser.id, todo.id)
      assert.equal(await prisma.todo.count({ where: { id: todo.id } }), 0)
    } finally {
      if (userIds.length > 0) {
        await prisma.todo.deleteMany({ where: { userId: { in: userIds } } })
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }

      await prisma.$disconnect()
    }
  },
)

test(
  'Prisma-backed board sharing lifecycle transitions stay actor and state scoped',
  { skip: !databaseUrl },
  async () => {
    if (!databaseUrl) {
      return
    }

    const prisma = createTestPrismaClient()
    const userIds: string[] = []

    try {
      const suffix = randomUUID()
      const users = await Promise.all(
        ['owner', 'recipient', 'pending-recipient', 'other-owner', 'outsider'].map(
          (label) =>
            prisma.user.create({
              data: {
                email: `sharing-${label}-${suffix}@todo.dev`,
                googleId: `sharing-${label}-${suffix}`,
              },
            }),
        ),
      )
      const [owner, recipient, pendingRecipient, otherOwner, outsider] = users
      userIds.push(...users.map((user) => user.id))
      const accepted = await prisma.boardShare.create({
        data: {
          ownerId: owner.id,
          recipientId: recipient.id,
          status: 'ACCEPTED',
          role: 'EDITOR',
        },
      })
      const pending = await prisma.boardShare.create({
        data: {
          ownerId: owner.id,
          recipientId: pendingRecipient.id,
          status: 'PENDING',
          role: 'VIEWER',
        },
      })
      const otherAccepted = await prisma.boardShare.create({
        data: {
          ownerId: otherOwner.id,
          recipientId: recipient.id,
          status: 'ACCEPTED',
          role: 'VIEWER',
        },
      })
      const sharingRepository = createBoardSharingRepository(prisma)
      const todoRepository = createTodoRepository(prisma)

      await assert.rejects(
        changeBoardShareRole(
          sharingRepository,
          outsider.id,
          accepted.id,
          'VIEWER',
        ),
        { message: 'Board share not found' },
      )
      await assert.rejects(
        changeBoardShareRole(
          sharingRepository,
          owner.id,
          pending.id,
          'EDITOR',
        ),
        { message: 'Board share not found' },
      )
      await changeBoardShareRole(
        sharingRepository,
        owner.id,
        accepted.id,
        'VIEWER',
      )
      assert.equal(
        (await prisma.boardShare.findUniqueOrThrow({ where: { id: accepted.id } }))
          .role,
        'VIEWER',
      )
      await assert.rejects(
        createBoardTodo(
          todoRepository,
          recipient.id,
          owner.id,
          'Viewer should not create',
        ),
        { message: 'Board not found' },
      )

      await changeBoardShareRole(
        sharingRepository,
        owner.id,
        accepted.id,
        'EDITOR',
      )
      await assert.rejects(
        cancelBoardInvitation(sharingRepository, outsider.id, pending.id),
        { message: 'Invitation not found' },
      )
      await cancelBoardInvitation(sharingRepository, owner.id, pending.id)
      assert.equal(
        (await prisma.boardShare.findUniqueOrThrow({ where: { id: pending.id } }))
          .status,
        'REVOKED',
      )
      await inviteToBoard(
        sharingRepository,
        owner.id,
        pendingRecipient.email,
        'EDITOR',
      )
      const resentInvitation = await prisma.boardShare.findUniqueOrThrow({
        where: {
          ownerId_recipientId: {
            ownerId: owner.id,
            recipientId: pendingRecipient.id,
          },
        },
      })
      assert.notEqual(resentInvitation.id, pending.id)
      assert.equal(resentInvitation.status, 'PENDING')
      assert.equal(resentInvitation.role, 'EDITOR')
      await assert.rejects(
        leaveBoardShare(sharingRepository, pendingRecipient.id, resentInvitation.id),
        { message: 'Board share not found' },
      )
      assert.equal(
        (await prisma.boardShare.findUniqueOrThrow({ where: { id: resentInvitation.id } })).status,
        'PENDING',
      )
      await respondToBoardInvitation(
        sharingRepository,
        pendingRecipient.id,
        resentInvitation.id,
        'DECLINED',
      )
      await assert.rejects(
        leaveBoardShare(sharingRepository, pendingRecipient.id, resentInvitation.id),
        { message: 'Board share not found' },
      )
      assert.equal(
        (await prisma.boardShare.findUniqueOrThrow({ where: { id: resentInvitation.id } })).status,
        'DECLINED',
      )
      await assert.rejects(
        respondToBoardInvitation(
          sharingRepository,
          pendingRecipient.id,
          pending.id,
          'ACCEPTED',
        ),
        { message: 'Invitation not found' },
      )

      await assert.rejects(
        leaveBoardShare(sharingRepository, outsider.id, otherAccepted.id),
        { message: 'Board share not found' },
      )
      await leaveBoardShare(sharingRepository, recipient.id, otherAccepted.id)
      assert.equal(
        (
          await prisma.boardShare.findUniqueOrThrow({
            where: { id: otherAccepted.id },
          })
        ).status,
        'REVOKED',
      )
      assert.equal(
        await sharingRepository.canViewBoard(otherOwner.id, recipient.id),
        false,
      )
      await assert.rejects(
        leaveBoardShare(sharingRepository, recipient.id, otherAccepted.id),
        { message: 'Board share not found' },
      )
      assert.equal(
        (await prisma.boardShare.findUniqueOrThrow({ where: { id: otherAccepted.id } })).status,
        'REVOKED',
      )

      await assert.rejects(
        revokeBoardShare(sharingRepository, outsider.id, accepted.id),
        { message: 'Board share not found' },
      )
      await revokeBoardShare(sharingRepository, owner.id, accepted.id)
      assert.equal(
        (await prisma.boardShare.findUniqueOrThrow({ where: { id: accepted.id } }))
          .status,
        'REVOKED',
      )
      await assert.rejects(
        createBoardTodo(
          todoRepository,
          recipient.id,
          owner.id,
          'Revoked recipient should not create',
        ),
        { message: 'Board not found' },
      )
    } finally {
      if (userIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }
      await prisma.$disconnect()
    }
  },
)
