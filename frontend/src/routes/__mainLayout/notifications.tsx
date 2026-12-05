import { useState } from "react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NoData } from "@/components/no-data";
import { PageHeading } from "@/components/page-heading";
import { notifications, readNotification } from "@/features/collaboration/api";

export const Route = createFileRoute("/__mainLayout/notifications")({
  validateSearch: (search): { before?: string } => ({
    before: typeof search.before === "string" && /^[a-f\d]{24}$/i.test(search.before) ? search.before : undefined,
  }),
  loaderDeps: ({ search: { before } }) => ({ before }),
  loader: ({ deps: { before } }) => notifications(before),
  pendingComponent: () => <p role="status">Loading notifications…</p>,
  errorComponent: NotificationsError,
  component: NotificationsPage,
});

function NotificationsError({ reset }: { reset: () => void }) {
  const router = useRouter();
  return <Alert variant="destructive">
    <AlertDescription>Unable to load notifications.</AlertDescription>
    <Button variant="outline" size="sm" onClick={() => void router.invalidate().then(reset)}>Try again</Button>
  </Alert>;
}

function NotificationsPage() {
  const { items, next } = Route.useLoaderData();
  const { before } = Route.useSearch();
  const router = useRouter();
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState("");
  const markRead = async (id: string) => {
    setPending((current) => new Set(current).add(id));
    setError("");
    try {
      await readNotification(id);
      await router.invalidate();
    } catch {
      setError("Unable to mark the notification as read. Try again.");
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };
  return <section className="flex flex-col gap-4" aria-labelledby="notifications-title">
    <PageHeading id="notifications-title" title="Notifications" />
    {!items.length && (before || next
      ? <p className="text-sm text-muted-foreground" role="status">No notifications on this page.</p>
      : <NoData text="You’re all caught up." />)}
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {items.map((item) => (
      <Card key={item.notification_id} className="flex-row flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0 flex-1 basis-52">
          {item.kind === "workspace_invitation" ? (
            <>
              <p className="wrap-anywhere text-sm font-medium">{item.title}</p>
              <p className="text-xs text-muted-foreground">Open your invitation link to accept.</p>
            </>
          ) : (
            <Link className="wrap-anywhere text-sm font-medium hover:underline" to="/workspaces/$workspaceId/projects/$projectId"
              params={{ workspaceId: item.workspace_id, projectId: item.project_id }} search={{ task: item.task_id }}>{item.title}</Link>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <time className="text-xs text-muted-foreground" dateTime={item.created_date}>{new Date(item.created_date).toLocaleString()}</time>
            <Badge variant="outline">{item.kind === "workspace_invitation" ? "Invitation" : "Task"}</Badge>
            {!item.read_at && <Badge variant="secondary">Unread</Badge>}
          </div>
        </div>
        {!item.read_at && <Button variant="outline" size="sm" disabled={pending.has(item.notification_id)} onClick={() => void markRead(item.notification_id)}>
          {pending.has(item.notification_id) ? "Saving…" : "Mark read"}
        </Button>}
      </Card>
    ))}
    {(before || next) && <nav aria-label="Notification history" className="flex flex-wrap gap-3">
      {before && <Link className="vynzo-link" to="/notifications" search={{}}>Newest notifications</Link>}
      {next && <Link className="vynzo-link" to="/notifications" search={{ before: next }}>Older notifications</Link>}
    </nav>}
  </section>;
}
