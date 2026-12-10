import { Skeleton } from "@/components/ui/skeleton";
import { PageToolbar } from "@/components/page-toolbar";
import { matchesSearch } from "@/lib/utils";
import { NoData } from "@/components/no-data";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { type Activity, projectActivity } from "./api";

const pageSize = 50;

export function ProjectActivity({ projectId, revision, actions, onRefresh }: { projectId: string; revision?: number; actions?: ReactNode; onRefresh: () => Promise<unknown> }) {
  const [history, setHistory] = useState<string[]>([]);
  const before = history.at(-1);
  const [page, setPage] = useState<{ before?: string; items: Activity[] } | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const items = page?.before === before ? page?.items : undefined;
  const next = items?.length === pageSize ? items.at(-1)?.id : undefined;
  const loading = !items && !error;
  const visible = items?.filter((item) => matchesSearch(query, item.actor_name, item.type.replaceAll(".", " "), item.resource?.label));

  useEffect(() => {
    let current = true;
    void projectActivity(projectId, before).then((rows) => {
      if (current) {
        setPage({ before, items: rows });
        setError("");
      }
    }, (cause: unknown) => {
      if (!current) return;
      if (cause instanceof ApiError && [401, 403, 404].includes(cause.status)) setPage(null);
      setError(before ? "Unable to load earlier activity." : "Unable to load activity.");
    });
    return () => { current = false; };
  }, [projectId, before, revision, retry]);

  function showPage(cursors: string[], keyboard: boolean) {
    if (keyboard) heading.current?.focus();
    setError("");
    setHistory(cursors);
  }

  return (
    <section className="flex flex-1 flex-col gap-3 rounded-lg border p-4" aria-label="Project activity">
      <h3 className="sr-only" ref={heading} tabIndex={-1}>Project activity</h3>
      <PageToolbar action={actions} onRefresh={onRefresh} search={{ label: "Search activity on this page", value: query, onChange: setQuery }} />
      {loading && <Skeleton className="h-24 w-full" role="status" aria-label="Loading activity" />}
      {visible?.length === 0 && <NoData fill text={items?.length ? "No activity matches your search." : before ? "No earlier activity." : "No activity yet."} />}
      <ul className="flex flex-col gap-2 pt-2">
        {visible?.map((item) => <li key={item.event_id} className="flex flex-col gap-1 text-sm sm:flex-row sm:justify-between sm:gap-4">
          <span className="min-w-0 wrap-anywhere">
            {item.actor_name ?? "Unavailable member"} · {item.type.replaceAll(".", " ")} · {item.resource?.label ?? "Unavailable resource"}
          </span>
          <time className="shrink-0 text-muted-foreground" dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString()}</time>
        </li>)}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {(before || next || error) && <div className="mt-3 flex flex-wrap gap-2">
        {before && <Button variant="outline" onClick={(event) => showPage([], event.detail === 0)}>Newest activity</Button>}
        {history.length > 1 && <Button variant="outline" onClick={(event) => showPage(history.slice(0, -1), event.detail === 0)}>Previous page</Button>}
        {next && <Button variant="outline" onClick={(event) => showPage([...history, next], event.detail === 0)}>Earlier activity</Button>}
        {error && <Button variant="outline" onClick={() => {
          setError("");
          setRetry((count) => count + 1);
        }}>Try again</Button>}
      </div>}
    </section>
  );
}
