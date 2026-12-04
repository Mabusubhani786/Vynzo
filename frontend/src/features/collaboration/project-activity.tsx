import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { type Activity, projectActivity } from "./api";

export function ProjectActivity({ projectId, revision }: { projectId: string; revision?: number }) {
  const [items, setItems] = useState<Activity[] | null>(null);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  useEffect(() => {
    let current = true;
    void projectActivity(projectId).then((rows) => {
      if (current) {
        setItems(rows);
        setHasMore(rows.length === 50);
        setError("");
      }
    }, () => { if (current) setError("Unable to load activity."); });
    return () => { current = false; };
  }, [projectId, revision]);
  return (
    <section className="rounded-lg border p-4" aria-label="Project activity">
      <h3 className="font-medium">Project activity</h3>
      {!items && !error ? <p role="status" className="pt-2 text-sm text-muted-foreground">Loading activity…</p> : null}
      {items?.length === 0 && <p className="pt-2 text-sm text-muted-foreground">No activity yet.</p>}
      <ul className="flex flex-col gap-2 pt-2">
        {items?.map((item) => <li key={item.event_id} className="flex justify-between gap-2 text-sm capitalize">
          <span className="min-w-0 break-words">
            {item.actor_name ?? "Unavailable member"} · {item.type.replaceAll(".", " ")} · {item.resource?.label ?? "Unavailable resource"}
          </span>
          <time className="shrink-0 text-muted-foreground" dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString()}</time>
        </li>)}
      </ul>
      {hasMore && <Button variant="outline" onClick={async () => {
        try {
          const rows = await projectActivity(projectId, items?.at(-1)?._id);
          setItems((previous) => [...(previous ?? []), ...rows]);
          setHasMore(rows.length === 50);
        } catch { setError("Unable to load earlier activity."); }
      }}>Earlier activity</Button>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}
