import { Skeleton } from "@/components/ui/skeleton";
import { RecordDialog } from "@/components/record-dialog";
import { NoData } from "@/components/no-data";
import { useEffect, useId, useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormCombobox } from "@/components/form-combobox";
import {
  createChecklistItem,
  createSubtask,
  deleteAttachment,
  deleteChecklistItem,
  downloadAttachment,
  listAttachments,
  listChecklist,
  toggleChecklistItem,
  uploadAttachment,
  type ChecklistItem,
  type ProductivityColumn,
  type ProductivityTask,
  type ProductivityTeam,
  type TaskAttachment,
} from "./api.ts";

interface Props {
  projectId: string;
  taskId: string;
  tasks: readonly ProductivityTask[];
  teams: readonly ProductivityTeam[];
  columns: readonly ProductivityColumn[];
  onChange: () => Promise<unknown> | unknown;
  onOpenTask?: (taskId: string) => void;
  canWrite?: boolean;
}

export function TaskDetailsProductivity(props: Props) {
  return <TaskProductivitySections key={props.taskId} {...props} />;
}

function TaskProductivitySections({
  taskId,
  tasks,
  teams,
  columns,
  onChange,
  onOpenTask,
  canWrite = true,
}: Props) {
  const labelId = useId();
  const [items, setItems] = useState<ChecklistItem[] | null>(null);
  const [files, setFiles] = useState<TaskAttachment[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [creating, setCreating] = useState<
    "subtask" | "item" | "attachment" | null
  >(null);
  const creationError = error && (
    <Alert variant="destructive" role="alert">
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  const task = tasks.find((candidate) => candidate.task_id === taskId);
  const children = tasks.filter(
    (candidate) => candidate.parent_task_id === taskId
  );
  const columnsById = new Map(
    columns.map((column) => [column.column_id, column])
  );
  const doneCount = children.filter(
    (child) => columnsById.get(child.column_id)?.is_done
  ).length;

  useEffect(() => {
    let current = true;
    Promise.all([listChecklist(taskId), listAttachments(taskId)]).then(
      ([checklist, attachments]) => {
        if (!current) return;
        setItems(checklist);
        setFiles(attachments);
      },
      (cause: unknown) => {
        if (current)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load task details."
          );
      }
    );
    return () => {
      current = false;
    };
  }, [taskId, retry]);

  async function run(operation: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await operation();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to update task details."
      );
    } finally {
      setBusy(false);
    }
  }

  function submitSubtask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      await createSubtask(taskId, {
        title: String(data.get("title")),
        team_id: String(data.get("team")),
      });
      setCreating(null);
      form.reset();
      await onChange();
    });
  }

  function submitChecklistItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      const item = await createChecklistItem(taskId, String(data.get("title")));
      setItems((current) => [...(current ?? []), item]);
      setCreating(null);
      form.reset();
    });
  }

  function submitAttachment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.size) return;
    void run(async () => {
      const attachment = await uploadAttachment(taskId, file);
      setFiles((current) => [attachment, ...(current ?? [])]);
      setCreating(null);
      form.reset();
    });
  }

  function download(file: TaskAttachment) {
    void run(async () => {
      const blob = await downloadAttachment(taskId, file.attachment_id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {error}
            {(!items || !files) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setError("");
                  setRetry((count) => count + 1);
                }}
              >
                Retry
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
      {task && !task.parent_task_id && (
        <section
          className="flex flex-col gap-2 border-t pt-4"
          aria-labelledby={`${labelId}-subtasks`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id={`${labelId}-subtasks`} className="font-semibold">
              Subtasks
            </h3>
            <p
              className="text-sm text-muted-foreground tabular-nums"
              aria-live="polite"
            >
              {doneCount} of {children.length} complete
            </p>
          </div>
          {children.length > 0 && (
            <ul className="divide-y border-y">
              {children.map((child) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                  key={child.task_id}
                >
                  {onOpenTask ? (
                    <Button
                      type="button"
                      variant="link"
                      className="h-auto max-w-full px-0 whitespace-normal"
                      onClick={() => onOpenTask(child.task_id)}
                    >
                      {child.title}
                    </Button>
                  ) : (
                    <span className="min-w-0 wrap-break-word">
                      {child.title}
                    </span>
                  )}
                  <span className="text-sm text-muted-foreground">
                    {columnsById.get(child.column_id)?.name ?? "No status"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {canWrite && (
            <RecordDialog
              open={creating === "subtask"}
              onOpenChange={(open) => {
                if (open) setError("");
                setCreating(open ? "subtask" : null);
              }}
              title="New subtask"
              description="Add work that belongs to this task."
              trigger={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="self-start"
                  disabled={busy || teams.length === 0}
                >
                  New subtask
                </Button>
              }
            >
              {creationError}
              <form className="flex flex-col gap-2" onSubmit={submitSubtask}>
                <FieldGroup className="grid gap-2 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={`${labelId}-subtask-title`}>
                      Subtask title
                    </FieldLabel>
                    <Input
                      id={`${labelId}-subtask-title`}
                      placeholder="Draft the release notes"
                      name="title"
                      autoComplete="off"
                      required
                      maxLength={200}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`${labelId}-subtask-team`}>
                      Owning team
                    </FieldLabel>
                    <FormCombobox
                      id={`${labelId}-subtask-team`}
                      name="team"
                      defaultValue={task.team_id}
                      required
                      className="w-full"
                      options={[
                        ...teams.map((team) => ({
                          value: team.team_id,
                          label: team.name,
                        })),
                      ]}
                    />
                  </Field>
                </FieldGroup>
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={busy || teams.length === 0}
                  className="self-start"
                >
                  Add subtask
                </Button>
              </form>
            </RecordDialog>
          )}
        </section>
      )}

      <section
        className="flex flex-col gap-2 border-t pt-4"
        aria-labelledby={`${labelId}-checklist`}
      >
        <h3 id={`${labelId}-checklist`} className="font-semibold">
          Checklist
        </h3>
        {items === null ? (
          error ? (
            <p role="status" className="text-sm text-muted-foreground">Checklist unavailable.</p>
          ) : (
            <Skeleton className="h-12 w-full" role="status" aria-label="Loading checklist" />
          )
        ) : items.length === 0 ? (
          <NoData text="No checklist items." />
        ) : (
          <ul className="divide-y border-y">
            {items.map((item) => (
              <li
                key={item.item_id}
                className="flex items-center justify-between gap-2 py-2"
              >
                <Field orientation="horizontal">
                  <Checkbox
                    id={item.item_id}
                    checked={item.done}
                    disabled={!canWrite || busy}
                    onCheckedChange={(checked) => {
                      void run(async () => {
                        const updated = await toggleChecklistItem(
                          taskId,
                          item.item_id,
                          checked
                        );
                        setItems(
                          (current) =>
                            current?.map((entry) =>
                              entry.item_id === item.item_id ? updated : entry
                            ) ?? []
                        );
                      });
                    }}
                  />
                  <FieldLabel
                    htmlFor={item.item_id}
                    className="min-w-0 wrap-break-word"
                  >
                    {item.title}
                  </FieldLabel>
                </Field>
                {canWrite && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    aria-label={`Remove checklist item ${item.title}`}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Remove “${item.title}” from this checklist?`
                        )
                      )
                        return;
                      void run(async () => {
                        await deleteChecklistItem(taskId, item.item_id);
                        setItems(
                          (current) =>
                            current?.filter(
                              (entry) => entry.item_id !== item.item_id
                            ) ?? []
                        );
                      });
                    }}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canWrite && (
          <RecordDialog
            open={creating === "item"}
            onOpenChange={(open) => {
              if (open) setError("");
              setCreating(open ? "item" : null);
            }}
            title="New checklist item"
            description="Add an item that can be checked off."
            trigger={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="self-start"
                disabled={busy || items === null}
              >
                New checklist item
              </Button>
            }
          >
            {creationError}
            <form
              className="flex items-end gap-2"
              onSubmit={submitChecklistItem}
            >
              <FieldGroup className="min-w-0">
                <Field>
                  <FieldLabel htmlFor={`${labelId}-checklist-title`}>
                    New checklist item
                  </FieldLabel>
                  <Input
                    id={`${labelId}-checklist-title`}
                    placeholder="Check the mobile layout"
                    name="title"
                    autoComplete="off"
                    required
                    maxLength={200}
                  />
                </Field>
              </FieldGroup>
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={busy || items === null}
              >
                Add item
              </Button>
            </form>
          </RecordDialog>
        )}
      </section>

      <section
        className="flex flex-col gap-2 border-t pt-4"
        aria-labelledby={`${labelId}-attachments`}
      >
        <h3 id={`${labelId}-attachments`} className="font-semibold">
          Attachments
        </h3>
        {files === null ? (
          error ? (
            <p role="status" className="text-sm text-muted-foreground">Attachments unavailable.</p>
          ) : (
            <Skeleton className="h-12 w-full" role="status" aria-label="Loading attachments" />
          )
        ) : files.length === 0 ? (
          <NoData text="No attachments." />
        ) : (
          <ul className="divide-y border-y">
            {files.map((file) => (
              <li
                key={file.attachment_id}
                className="flex flex-wrap items-center gap-2 py-2"
              >
                <p className="min-w-0 flex-1 wrap-break-word">{file.name}</p>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {Math.ceil(file.size / 1024)} KB
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  aria-label={`Download ${file.name}`}
                  onClick={() => download(file)}
                >
                  Download
                </Button>
                {canWrite && file.can_delete && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Remove attachment ${file.name}`}
                    onClick={() => {
                      if (
                        !window.confirm(`Remove “${file.name}” from this task?`)
                      )
                        return;
                      void run(async () => {
                        await deleteAttachment(taskId, file.attachment_id);
                        setFiles(
                          (current) =>
                            current?.filter(
                              (entry) =>
                                entry.attachment_id !== file.attachment_id
                            ) ?? []
                        );
                      });
                    }}
                  >
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canWrite && (
          <RecordDialog
            open={creating === "attachment"}
            onOpenChange={(open) => {
              if (open) setError("");
              setCreating(open ? "attachment" : null);
            }}
            title="New attachment"
            description="Upload a file to this task."
            trigger={
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="self-start"
                disabled={busy || files === null}
              >
                New attachment
              </Button>
            }
          >
            {creationError}
            <form className="flex items-end gap-2" onSubmit={submitAttachment}>
              <FieldGroup className="min-w-0">
                <Field>
                  <FieldLabel htmlFor={`${labelId}-attachment-file`}>
                    File (PDF, PNG, or JPEG up to 2 MB)
                  </FieldLabel>
                  <Input
                    id={`${labelId}-attachment-file`}
                    name="file"
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    required
                  />
                </Field>
              </FieldGroup>
              <Button
                type="submit"
                size="sm"
                variant="outline"
                disabled={busy || files === null}
              >
                Attach file
              </Button>
            </form>
          </RecordDialog>
        )}
      </section>
    </div>
  );
}
