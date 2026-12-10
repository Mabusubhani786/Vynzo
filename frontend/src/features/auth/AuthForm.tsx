import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowRight, CircleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/page-heading";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { PasswordInput } from "@/components/password-input";
import { ApiError } from "@/lib/api.ts";
import { useAuth } from "@/lib/auth.tsx";

type FieldName = "name" | "email" | "password";
type FieldErrors = Partial<Record<FieldName, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateField = (field: FieldName, value: string, isSignUp: boolean): string => {
  if (field === "name" && !value.trim()) return "Enter your name";
  if (field === "email") {
    if (!value.trim()) return "Enter your email";
    if (!EMAIL_PATTERN.test(value.trim())) return "Enter a valid email address";
    if (!isSignUp && value.trim().length > 254) return "Use an email address with 254 characters or fewer";
  }
  if (field === "password") {
    if (!value) return "Enter your password";
    if (isSignUp && value.length < 8) return "Password must be at least 8 characters";
    if (!isSignUp && value.length > 128) return "Use a password with 128 characters or fewer";
  }
  return "";
};

function signInError(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.status === 401) return "Check your email and password, then try again.";
    if (cause.status === 429) return "Too many sign-in attempts. Wait a moment, then try again.";
    if (cause.status < 500 && cause.code !== "invalid_response") return cause.message;
  }
  if (cause instanceof TypeError) return "Check your connection, then try signing in again.";
  return "Sign-in is temporarily unavailable. Try again in a moment.";
}

export function AuthForm({ mode, returnTo }: { mode: "sign-in" | "sign-up"; returnTo?: string | undefined }) {
  const isSignUp = mode === "sign-up";
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failedAttempt, setFailedAttempt] = useState(0);
  const inFlight = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();

  useEffect(() => {
    if (failedAttempt) summaryRef.current?.focus();
  }, [failedAttempt]);

  const fields: FieldName[] = isSignUp
    ? ["name", "email", "password"]
    : ["email", "password"];

  const change = (field: FieldName, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (!isSignUp && formError) setFormError(null);
    if (fieldErrors[field]) {
      setFieldErrors((current) => ({ ...current, [field]: validateField(field, value, isSignUp) }));
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    setFormError(null);
    const errors: FieldErrors = {};
    for (const field of fields) {
      const message = validateField(field, values[field], isSignUp);
      if (message) errors[field] = message;
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFailedAttempt((count) => count + 1);
      return;
    }

    inFlight.current = true;
    setBusy(true);
    try {
      if (isSignUp) await register(values.name.trim(), values.email.trim(), values.password);
      else await login(values.email.trim(), values.password);
      if (returnTo) router.history.replace(returnTo);
      else await navigate({ to: isSignUp ? "/workspaces" : "/home" });
    } catch (cause) {
      const serverErrors: FieldErrors = {};
      if (cause instanceof ApiError && cause.code === "validation_error") {
        for (const detail of cause.details) {
          const field = detail.field.split(".")[0] as FieldName;
          if (fields.includes(field)) serverErrors[field] = detail.message;
        }
      }
      setFieldErrors(serverErrors);
      if (Object.keys(serverErrors).length === 0) {
        setFormError(isSignUp
          ? cause instanceof Error ? cause.message : "Unable to create account"
          : signInError(cause));
      }
      setFailedAttempt((count) => count + 1);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const fieldMessages = (Object.entries(fieldErrors) as [FieldName, string][]).filter(
    ([, message]) => Boolean(message),
  );
  const showSummary = formError || ((isSignUp || failedAttempt > 0) && fieldMessages.length > 0);

  const renderField = (field: FieldName, type: string, label: string, placeholder: string) => {
    const Control = field === "password" ? PasswordInput : Input;
    return (
      <Field data-invalid={Boolean(fieldErrors[field])}>
        <FieldLabel htmlFor={field}>{label}</FieldLabel>
        <Control
          id={field}
          name={field}
          type={type}
          autoComplete={
            field === "email"
              ? (isSignUp ? "email" : "username")
              : field === "name"
                ? "name"
                : isSignUp
                  ? "new-password"
                  : "current-password"
          }
          required
          minLength={isSignUp && field === "password" ? 8 : undefined}
          readOnly={!isSignUp && busy}
          value={values[field]}
          onChange={(event) => change(field, event.target.value)}
          onBlur={() =>
            setFieldErrors((current) => ({
              ...current,
              [field]: validateField(field, values[field], isSignUp),
            }))
          }
          aria-invalid={Boolean(fieldErrors[field])}
          aria-describedby={fieldErrors[field] ? `${field}-error` : undefined}
          placeholder={placeholder}
          className={isSignUp ? "pointer-coarse:min-h-11" : "h-11 text-base md:text-base [&>[data-slot=input-group-control]]:h-full"}
        />
        <FieldError id={`${field}-error`}>{fieldErrors[field]}</FieldError>
      </Field>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {isSignUp ? (
        <PageHeading title="Create your account" />
      ) : (
        <header className="flex flex-col gap-2.5">
          <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">Sign in</h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            Use your Vynzo account to open your workspace.
          </p>
        </header>
      )}

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {showSummary ? (
          <Alert
            variant="destructive"
            className="wrap-anywhere"
            ref={summaryRef}
            tabIndex={-1}
            aria-labelledby="auth-error-title"
          >
            {!isSignUp && <CircleAlert aria-hidden="true" />}
            <AlertTitle id="auth-error-title">
              {isSignUp ? "There is a problem" : formError ? "Unable to sign in" : "Check your sign-in details"}
            </AlertTitle>
            <AlertDescription>
              {formError ? <p>{formError}</p> : (
                <ul className="mt-1 list-disc ps-5">
                  {fieldMessages.map(([field, message]) => (
                    <li key={field}>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="h-auto justify-start p-0 text-start whitespace-normal text-current"
                        onClick={() => document.getElementById(field)?.focus()}
                      >
                        {message}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup>
          {isSignUp ? renderField("name", "text", "Name", "Jordan Lee") : null}
          {renderField("email", "email", "Email", "jordan@example.com")}
          {renderField("password", "password", "Password", isSignUp ? "At least 8 characters" : "Enter your password")}
        </FieldGroup>

        <Button type="submit" className={isSignUp ? undefined : "relative h-11 text-base"} disabled={busy} aria-busy={busy}>
          {busy && isSignUp && <Spinner data-icon="inline-start" aria-hidden="true" />}
          {isSignUp ? "Sign up" : "Sign in"}
          {!isSignUp && (busy ? (
            <Spinner className="absolute end-3" aria-hidden="true" />
          ) : (
            <ArrowRight className="absolute end-3 rtl:rotate-180" aria-hidden="true" />
          ))}
        </Button>
      </form>

      <Separator />
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        {isSignUp ? "Already have an account? " : "Don't have an account? "}
        <Link
          to={isSignUp ? "/sign-in" : "/sign-up"}
          className="vynzo-link inline-flex min-h-8 items-center font-medium"
        >
          {isSignUp ? "Sign in" : "Sign up"}
        </Link>
      </p>
    </div>
  );
}
