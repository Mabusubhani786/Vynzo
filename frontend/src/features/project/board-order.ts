import type { Task } from "./api.ts"

export function tasksInColumn(tasks: readonly Task[], columnId: string) {
  return tasks
    .filter((task) => task.column_id === columnId)
    .sort(
      (left, right) =>
        left.position - right.position ||
        left.task_id.localeCompare(right.task_id)
    )
}

export function previewTaskMove(
  tasks: readonly Task[],
  task: Task,
  destination: string,
  position: number
) {
  const remaining = tasks.filter((item) => item.task_id !== task.task_id)
  const ordered = tasksInColumn(remaining, destination)
  ordered.splice(position, 0, { ...task, column_id: destination })
  return [
    ...remaining.filter((item) => item.column_id !== destination),
    ...ordered.map((item, index) => ({ ...item, position: index })),
  ]
}

export function positionBeforeTask(
  tasks: readonly Task[],
  moved: Task,
  target: Task
) {
  return tasksInColumn(tasks, target.column_id)
    .filter((task) => task.task_id !== moved.task_id)
    .findIndex((task) => task.task_id === target.task_id)
}
