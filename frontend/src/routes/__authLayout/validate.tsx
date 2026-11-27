import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/__authLayout/validate")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Verify your email</h1>
      <form className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="code">Verification code</FieldLabel>
            <Input
              id="code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              className="tracking-widest"
            />
          </Field>
        </FieldGroup>
        <Button type="submit">Verify</Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        Didn&apos;t receive a code?{" "}
        <Button variant="link" type="button" size="sm" className="h-auto p-0">
          Resend
        </Button>
      </p>
    </div>
  );
}
