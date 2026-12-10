import { Skeleton } from "@/components/ui/skeleton";
import { FormCombobox } from "@/components/form-combobox";
import { NoData } from "@/components/no-data";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { request } from "@/lib/api";
import { useAppStore } from "@/store/app-store";
import { comments, deleteComment, saveComment, type Comment } from "./api";

export function TaskDiscussion({
  taskId,
  projectId,
  revision,
  canWrite,
}: {
  taskId: string;
  projectId: string;
  revision?: number;
  canWrite: boolean;
}) {
  const memberId = useAppStore((store) => store.member?.member_id);
  const [items, setItems] = useState<Comment[] | null>(null);
  const [members, setMembers] = useState<{ member_id: string; name: string }[]>(
    []
  );
  const [content, setContent] = useState("");
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  useEffect(() => {
    let current = true;
    void comments(taskId).then(
      (rows) => {
        if (current) {
          setItems(rows);
          setHasMore(rows.length === 50);
          setError("");
        }
      },
      () => {
        if (current) setError("Unable to load discussion.");
      }
    );
    void request<{ member_id: string; name: string }[]>(
      `/api/v1/projects/${projectId}/mentionable-members`
    ).then(
      (rows) => {
        if (current) setMembers(rows);
      },
      () => undefined
    );
    return () => {
      current = false;
    };
  }, [taskId, projectId, revision]);

  const update = async (operation: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await operation();
      const rows = await comments(taskId);
      setItems(rows);
      setHasMore(rows.length === 50);
      setEditing(undefined);
      setContent("");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update discussion."
      );
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (content.trim())
      void update(() => saveComment(taskId, content.trim(), editing));
  };
  const loadMore = async () => {
    try {
      const before = items?.at(-1)?.id;
      if (!before) return;
      const more = await comments(taskId, before);
      setItems((previous) => [...(previous ?? []), ...more]);
      setHasMore(more.length === 50);
    } catch {
      setError("Unable to load earlier comments.");
    }
  };
  const display = (value: string) =>
    value.replace(
      /@\[([^\]]+)\]/g,
      (token, id: string) =>
        members.find((member) => member.member_id === id)?.name || token
    );
  return (
    <section className="flex flex-col gap-3" aria-label="Task discussion">
      <h3 className="font-medium">Discussion</h3>
      {items === null && !error ? (
        <Skeleton className="h-16 w-full" role="status" aria-label="Loading discussion" />
      ) : null}
      {items?.length === 0 ? <NoData text="No comments yet." /> : null}
      {items?.map((item) => (
        <article
          key={item.comment_id}
          className="flex flex-col gap-2 rounded-lg border p-3"
        >
          <p className="text-sm font-medium">{item.author_name}</p>
          <p className="text-sm break-words whitespace-pre-wrap">
            {display(item.content)}
          </p>
          {canWrite && item.author_id === memberId && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setEditing(item.comment_id);
                  setContent(item.content);
                }}
              >
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Delete this comment?"))
                    void update(() => deleteComment(taskId, item.comment_id));
                }}
              >
                Delete
              </Button>
            </div>
          )}
        </article>
      ))}
      {hasMore && (
        <Button variant="outline" onClick={() => void loadMore()}>
          Earlier comments
        </Button>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {canWrite && (
        <form onSubmit={submit} className="flex flex-col items-start gap-2">
          <Field>
            <FieldLabel htmlFor="comment-content">
              {editing ? "Edit comment" : "Add a comment"}
            </FieldLabel>
            <Textarea
              id="comment-content"
              placeholder="Share an update or ask a question"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              required
              maxLength={5000}
            />
          </Field>
          {members.length > 0 && (
            <FormCombobox
              aria-label="Mention a member"
              placeholder="Mention a member"
              value={null}
              options={members.map((member) => ({
                value: member.member_id,
                label: member.name,
              }))}
              onValueChange={(memberId) => {
                if (memberId)
                  setContent((value) => `${value} @[${memberId}]`.trimStart());
              }}
            />
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy || !content.trim()}>
              {editing ? "Save comment" : "Post comment"}
            </Button>
            {editing && (
              <Button
                variant="ghost"
                onClick={() => {
                  setEditing(undefined);
                  setContent("");
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
