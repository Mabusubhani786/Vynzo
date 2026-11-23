import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/__mainLayout/projects/$projectId/")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/projects/$projectId/board", params: { projectId: params.projectId } });
  },
});
