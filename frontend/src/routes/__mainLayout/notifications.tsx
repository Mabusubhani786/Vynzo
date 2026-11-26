import { NoData } from "@/components/no-data.tsx";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/__mainLayout/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  return (
    <NoData text="You’re all caught up." />
  );
}
