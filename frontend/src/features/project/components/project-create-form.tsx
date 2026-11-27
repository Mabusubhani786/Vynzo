import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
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
    <Card className="p-4 sm:p-5">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <FieldGroup className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <Field>
            <FieldLabel htmlFor="project-name">Project name</FieldLabel>
            <Input id="project-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="team-name">Initial team</FieldLabel>
            <Input id="team-name" required value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? "Creating..." : "Create"}
          </Button>
        </FieldGroup>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    </Card>
  );
}
