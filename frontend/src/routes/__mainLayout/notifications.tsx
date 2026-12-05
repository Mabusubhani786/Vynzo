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
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState("");
  const markRead = async (id: string) => {
    setPending(id);
    setError("");
    try {
      await readNotification(id);
      await router.invalidate();
    } catch {
      setError("Unable to mark the notification as read. Try again.");
    } finally {
      setPending(undefined);
    }
  };
  return <section className="flex flex-col gap-4" aria-labelledby="notifications-title">
    <PageHeading id="notifications-title" title="Notifications" />
    {!items.length && <NoData text={before || next ? "No notifications on this page." : "You’re all caught up."} />}
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {items.map((item) => (
      <Card key={item.notification_id} className="flex-row flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          {item.kind === "workspace_invitation" ? (
            <>
              <p className="break-words text-sm font-medium">{item.title}</p>
              <p className="text-xs text-muted-foreground">Open your invitation link to accept.</p>
            </>
          ) : (
            <Link className="break-words text-sm font-medium hover:underline" to="/workspaces/$workspaceId/projects/$projectId"
              params={{ workspaceId: item.workspace_id, projectId: item.project_id }} search={{ task: item.task_id }}>{item.title}</Link>
          )}
          <div className="mt-1 flex items-center gap-2">
            <time className="text-xs text-muted-foreground" dateTime={item.created_date}>{new Date(item.created_date).toLocaleString()}</time>
            {!item.read_at && <Badge variant="secondary">Unread</Badge>}
          </div>
        </div>
        {!item.read_at && <Button variant="outline" size="sm" disabled={Boolean(pending)} onClick={() => void markRead(item.notification_id)}>
          {pending === item.notification_id ? "Saving…" : "Mark read"}
        </Button>}
      </Card>
    ))}
    {(before || next) && <nav aria-label="Notification history" className="flex flex-wrap gap-3">
      {before && <Link className="vynzo-link" to="/notifications" search={{}}>Newest notifications</Link>}
      {next && <Link className="vynzo-link" to="/notifications" search={{ before: next }}>Older notifications</Link>}
    </nav>}
  </section>;
}
