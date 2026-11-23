import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Column, Team } from "../api.ts";

interface Props {
  columns: Column[];
  teams: Team[];
  onCreate: (input: { column_id: string; team_id: string; title: string }) => Promise<void>;
}

export function TaskCreateForm({ columns, teams, onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [columnId, setColumnId] = useState(columns[0]?.column_id ?? "");
  const [teamId, setTeamId] = useState(teams[0]?.team_id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!title.trim() || !columnId || !teamId) return;
    setError(null);
    setBusy(true);
    try {
      await onCreate({ column_id: columnId, team_id: teamId, title: title.trim() });
      setTitle("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create task");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="vynzo-panel vynzo-panel-pad grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <Input
          aria-label="Task title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
          placeholder="New task"
          className="vynzo-input"
        />
        <select aria-label="Column" value={columnId} onChange={(e) => setColumnId(e.target.value)} className="vynzo-select">
          {columns.map((column) => <option key={column.column_id} value={column.column_id}>{column.name}</option>)}
        </select>
        <select aria-label="Team" value={teamId} onChange={(e) => setTeamId(e.target.value)} className="vynzo-select">
          {teams.map((team) => <option key={team.team_id} value={team.team_id}>{team.name}</option>)}
        </select>
        <Button onClick={submit} disabled={busy} className="vynzo-btn">
          {busy ? "Adding..." : "Add task"}
        </Button>
      </div>
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
    </div>
  );
}
