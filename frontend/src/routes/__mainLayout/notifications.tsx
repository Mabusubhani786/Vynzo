import { Spinner } from "@/components/ui/spinner";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { PageToolbar } from "@/components/page-toolbar";
import { matchesSearch } from "@/lib/utils";
import { useState } from "react";
import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { ClipboardList, Mail } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NoData } from "@/components/no-data";
import { acceptTeamInvitation, notifications, readNotification, type Notification } from "@/features/collaboration/api";

export const Route = createFileRoute("/__mainLayout/notifications")({
  validateSearch: (search): { before?: string } => ({
    before: typeof search.before === "string" && /^[a-f\d]{24}$/i.test(search.before) ? search.before : undefined,
  }),
  loaderDeps: ({ search: { before } }) => ({ before }),
  loader: ({ deps: { before } }) => notifications(before),
  pendingComponent: () => <Skeleton className="h-28 w-full max-w-4xl" role="status" aria-label="Loading notifications" />,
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
  const navigate = useNavigate();
  const router = useRouter();
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const visible = items.filter((item) => matchesSearch(query, item.title,
    item.kind === "task" ? "task" : "invitation",
    item.read_at ? "read" : "unread"));

  const markRead = async (id: string) => {
    setPending((current) => new Set(current).add(id));
    setError("");
    try {
      await readNotification(id);
      await router.invalidate();
      toast.add({ title: "Marked as read" });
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
  const accept = async (item: Extract<Notification, { kind: "team_invitation" }>) => {
    setPending((current) => new Set(current).add(item.notification_id));
    setError("");
    try {
      const team = await acceptTeamInvitation(item.invitation_id);
      await navigate({ to: "/workspaces/$workspaceId/projects/$projectId",
        params: { workspaceId: team.workspace_id, projectId: team.project_id },
        search: { view: "teams", team: team.team_id } });
      toast.add({ title: "You joined the team" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to accept the team invitation.");
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(item.notification_id);
        return next;
      });
    }
  };

  return <section className="flex flex-1 flex-col gap-5" aria-labelledby="notifications-title">
    <PageToolbar
        search={{ label: "Search notifications on this page", value: query, onChange: setQuery }} id="notifications-title" title="Notifications" />

    {visible.length === 0 && (
      <NoData fill text={items.length
        ? "No notifications match your search."
        : before || next ? "No notifications on this page." : "You’re all caught up."}
      />
    )}
    {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
    {visible.length > 0 && (
      <Card size="sm" className="w-full max-w-4xl py-0">
        <ul className="divide-y divide-border">
          {visible.map((item) => {
            const Icon = item.kind === "task" ? ClipboardList : Mail;
            const itemPending = pending.has(item.notification_id);
            return (
                  <li key={item.notification_id} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 basis-40">
                      {item.kind === "task" ? (
                        <Link className="wrap-anywhere text-sm font-medium hover:underline" to="/workspaces/$workspaceId/projects/$projectId"
                          params={{ workspaceId: item.workspace_id, projectId: item.project_id }} search={{ task: item.task_id }}>{item.title}</Link>
                      ) : (
                        <>
                          <p className="wrap-anywhere text-sm font-medium">{item.title}</p>
                          {item.kind === "workspace_invitation" && <p className="text-xs text-muted-foreground">Open your invitation link to accept.</p>}
                        </>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <time className="text-xs text-muted-foreground" dateTime={item.created_date}>{new Date(item.created_date).toLocaleString()}</time>
                        <Badge variant="outline">{item.kind === "task" ? "Task" : "Invitation"}</Badge>
                        {!item.read_at && <Badge variant="secondary">Unread</Badge>}
                      </div>
                    </div>
                    {item.kind === "team_invitation" && (
                      <Button size="sm" disabled={itemPending} aria-busy={itemPending} onClick={() => void accept(item)}>
                        {itemPending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                        Accept invitation
                      </Button>
                    )}
                    {!item.read_at && item.kind !== "team_invitation" && <Button variant="outline" size="sm" disabled={itemPending} aria-busy={itemPending} onClick={() => void markRead(item.notification_id)}>
                      {itemPending && <Spinner data-icon="inline-start" aria-hidden="true" />}
                      Mark read
                    </Button>}
                  </li>
            );
          })}
        </ul>
      </Card>
    )}
    {(before || next) && (
      <Pagination aria-label="Notification history" className="mx-0 max-w-4xl justify-start">
        <PaginationContent className="flex-wrap gap-2">
          {before && <PaginationItem><Link to="/notifications" search={{}} className={buttonVariants({ variant: "outline" })}>Newest notifications</Link></PaginationItem>}
          {next && <PaginationItem><Link to="/notifications" search={{ before: next }} className={buttonVariants({ variant: "outline" })}>Older notifications</Link></PaginationItem>}
        </PaginationContent>
      </Pagination>
    )}
  </section>;
}
