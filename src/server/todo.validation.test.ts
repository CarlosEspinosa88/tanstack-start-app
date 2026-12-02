import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CreateSubtaskInput,
  CreateTodoInput,
  UpdateSubtaskInput,
  UpdateTodoInput,
} from './todo.validation'

test('todo descriptions are optional, trimmed, and length-limited', () => {
  assert.deepEqual(
    CreateTodoInput.parse({ title: 'Review release', description: '  Check notes  ' }),
    { title: 'Review release', description: 'Check notes' },
  )
  assert.equal(CreateTodoInput.safeParse({
    title: 'Review release',
    description: 'x'.repeat(2001),
  }).success, false)
  assert.equal(UpdateTodoInput.safeParse({ id: 'todo-1', description: null }).success, true)
  assert.equal(UpdateTodoInput.safeParse({ id: 'todo-1' }).success, false)
})

test('subtask inputs validate titles and require a parent and an update field', () => {
  assert.deepEqual(
    CreateSubtaskInput.parse({
      todoId: 'todo-1',
      title: '  Draft agenda  ',
    }),
    { todoId: 'todo-1', title: 'Draft agenda' },
  )
  assert.equal(CreateSubtaskInput.safeParse({
    todoId: 'todo-1',
    title: '   ',
  }).success, false)
  assert.equal(UpdateSubtaskInput.safeParse({
    id: 'subtask-1',
    todoId: 'todo-1',
    done: true,
  }).success, true)
  assert.equal(UpdateSubtaskInput.safeParse({
    id: 'subtask-1',
    todoId: 'todo-1',
  }).success, false)
})
