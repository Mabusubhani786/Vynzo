import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/__authLayout/validate")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="vynzo-page-title">Verify your email</h1>
        <p className="vynzo-subtitle">Enter the 6-digit code sent to your email.</p>
      </div>
      <form className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
        <div className="vynzo-field">
          <label htmlFor="code" className="vynzo-label">Verification code</label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            className="vynzo-input tracking-widest"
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
