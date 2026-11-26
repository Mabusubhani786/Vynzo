import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/__authLayout/validate")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Verify your email</h1>
      <form className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
        <div className="vynzo-field">
          <label htmlFor="code" className="vynzo-label">Verification code</label>
          <Input
            id="code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            className="tracking-widest"
          />
        </div>
        <Button type="submit" className="vynzo-btn">Verify</Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        Didn&apos;t receive a code?{" "}
        <button type="button" className="vynzo-link">Resend</button>
      </p>
    </div>
  );
}
