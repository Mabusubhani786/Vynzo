import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

  const columnItems = columns.map((column) => ({ value: column.column_id, label: column.name }));
  const teamItems = teams.map((team) => ({ value: team.team_id, label: team.name }));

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
        />
        <Select
          items={columnItems}
          value={columnId}
          onValueChange={(value) => setColumnId(value ?? "")}
        >
          <SelectTrigger aria-label="Column">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {columnItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          items={teamItems}
          value={teamId}
          onValueChange={(value) => setTeamId(value ?? "")}
        >
          <SelectTrigger aria-label="Team">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {teamItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button onClick={submit} disabled={busy} className="vynzo-btn">
          {busy ? "Adding..." : "Add task"}
        </Button>
      </div>
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
    </div>
  );
}
