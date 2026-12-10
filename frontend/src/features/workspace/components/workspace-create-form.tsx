import { Spinner } from "@/components/ui/spinner";
import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Workspace } from "../api.ts";

interface Props {
  onCreate: (name: string) => Promise<Workspace>;
}

export function WorkspaceCreateForm({ onCreate }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter a workspace name");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onCreate(name.trim());
      setName("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to create workspace"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <FieldGroup>
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="workspace-name">New workspace name</FieldLabel>
          <Input
            id="workspace-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "workspace-error" : undefined}
            placeholder="Product team"
          />
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
            Create
          </Button>
          <FieldError id="workspace-error">{error}</FieldError>
        </Field>
      </FieldGroup>
    </form>
  );
}
