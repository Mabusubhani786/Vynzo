import { describe, expect, it } from "vitest";
import { addDependency, assignPlannedTask } from "./planning.rules.ts";

describe("planning rules", () => {
  it("rejects a dependency that would make a transitive cycle", () => {
    const existing = [
      { task_id: "A", depends_on: "B" },
      { task_id: "B", depends_on: "C" },
    ];
    expect(() => addDependency(existing, { task_id: "C", depends_on: "A" })).toThrow("cycle");
    expect(addDependency(existing, { task_id: "D", depends_on: "A" })).toHaveLength(3);
  });

  it("retains a deterministic order while moving a task across sprints", () => {
    expect(assignPlannedTask([
      { task_id: "A", sprint_id: null, position: 0 },
      { task_id: "B", sprint_id: "sprint", position: 0 },
    ], { task_id: "A", sprint_id: "sprint", position: 0 })).toEqual([
      { task_id: "A", sprint_id: "sprint", position: 0 },
      { task_id: "B", sprint_id: "sprint", position: 1 },
    ]);
  });
});
