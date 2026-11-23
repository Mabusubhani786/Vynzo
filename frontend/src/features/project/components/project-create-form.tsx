import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Project } from "../api.ts";

interface Props {
  onCreate: (name: string, initialTeamName: string) => Promise<Project>;
}

export function ProjectCreateForm({ onCreate }: Props) {
  const [name, setName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onCreate(name, teamName);
      setName("");
      setTeamName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create project");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        <div className="vynzo-field">
          <label htmlFor="project-name" className="vynzo-label">Project name</label>
          <Input id="project-name" required value={name} onChange={(e) => setName(e.target.value)} className="vynzo-input" />
        </div>
        <div className="vynzo-field">
          <label htmlFor="team-name" className="vynzo-label">Initial team</label>
          <Input id="team-name" required value={teamName} onChange={(e) => setTeamName(e.target.value)} className="vynzo-input" />
        </div>
        <Button type="submit" disabled={busy} className="vynzo-btn">
          {busy ? "Creating..." : "Create"}
        </Button>
      </div>
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
    </form>
  );
}
