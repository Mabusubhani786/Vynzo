import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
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
      setError(cause instanceof Error ? cause.message : "Unable to create workspace");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
      <div className="vynzo-field">
        <label htmlFor="workspace-name" className="vynzo-label">New workspace name</label>
        <div className="flex gap-2">
          <Input
            id="workspace-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "workspace-error" : undefined}
            placeholder="Product team"
            className="vynzo-input"
          />
          <Button type="submit" disabled={busy} className="vynzo-btn">
            {busy ? "Creating..." : "Create"}
          </Button>
        </div>
      </div>
      {error ? <p id="workspace-error" role="alert" className="vynzo-error">{error}</p> : null}
    </form>
  );
}
