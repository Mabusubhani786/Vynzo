import assert from "node:assert/strict"
import test from "node:test"
import {
  positionBeforeTask,
  previewTaskMove,
  tasksInColumn,
} from "../src/features/project/board-order.ts"
import type { Task } from "../src/features/project/api.ts"

const task = (task_id: string, position: number, column_id = "todo"): Task => ({
  task_id,
  position,
  column_id,
  project_id: "project",
  team_id: "team",
  title: task_id,
  priority: "medium",
  reporter_id: "member",
  version: 1,
})

test("moving down before a task uses its position after removal of the moved task", () => {
  const [a, b, c] = [task("a", 0), task("b", 1), task("c", 2)]
  const tasks = [a, b, c]
  const position = positionBeforeTask(tasks, a, c)
  const preview = previewTaskMove(tasks, a, "todo", position)
  assert.deepEqual(
    tasksInColumn(preview, "todo").map((item) => item.task_id),
    ["b", "a", "c"]
  )
  assert.equal(a.position, 0)
})

test("moving between columns preserves items and inserts in the requested order", () => {
  const [a, b, c] = [task("a", 0), task("b", 0, "done"), task("c", 1, "done")]
  const preview = previewTaskMove([a, b, c], a, "done", 1)
  assert.deepEqual(
    tasksInColumn(preview, "done").map((item) => item.task_id),
    ["b", "a", "c"]
  )
  assert.equal(tasksInColumn(preview, "todo").length, 0)
})

test("hidden subtasks still occupy persisted ordering positions", () => {
  const first = task("first", 0)
  const child = { ...task("child", 1), parent_task_id: "first" }
  const second = task("second", 2)
  const incoming = task("incoming", 0, "review")
  const tasks = [first, child, second, incoming]
  const insertion = positionBeforeTask(tasks, incoming, second)
  const reordered = previewTaskMove(tasks, incoming, "todo", insertion)
  assert.deepEqual(
    tasksInColumn(reordered, "todo").map((item) => item.task_id),
    ["first", "child", "incoming", "second"]
  )
})
