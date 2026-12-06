import { PageHeading } from "@/components/page-heading";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/__mainLayout/access-denied")({
  component: AccessDeniedPage,
});

function AccessDeniedPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeading visuallyHidden title="Access denied" />
      <p className="text-muted-foreground">You don’t have access to this page or it doesn’t exist.</p>
      <Card className="flex flex-wrap gap-3 p-4 sm:p-5">
        <Button nativeButton={false} render={<Link to="/home" />}>Go home</Button>
        <Button nativeButton={false} variant="secondary" render={<Link to="/sign-in" />}>
          Sign in
        </Button>
      </Card>
    </div>
  );
}
