import { createFileRoute } from "@tanstack/react-router";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getProject } from "@/features/project/api.ts";

export const Route = createFileRoute(
  "/__mainLayout/workspaces/$workspaceId/projects/$projectId",
)({
  loader: ({ params }) => getProject(params.projectId),
  component: ProjectDetailPage,
});

function ProjectDetailPage() {
  const project = Route.useLoaderData();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{project.name}</CardTitle>
        <CardDescription>{project.description ?? "Project details"}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
        <p>Status: {project.status}</p>
        <p>Teams: {project.team_ids.length}</p>
      </CardContent>
    </Card>
  );
}
