import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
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

const validateField = (field: FieldName, value: string): string => {
  if (field === "name" && !value.trim()) return "Enter your name";
  if (field === "email") {
    if (!value.trim()) return "Enter your email";
    if (!EMAIL_PATTERN.test(value.trim())) return "Enter a valid email address";
  }
  if (field === "password") {
    if (!value) return "Enter your password";
    if (value.length < 8) return "Password must be at least 8 characters";
  }
  return "";
};

export function AuthForm({ mode, returnTo }: { mode: "sign-in" | "sign-up"; returnTo?: string | undefined }) {
  const isSignUp = mode === "sign-up";
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failedAttempt, setFailedAttempt] = useState(0);
  const shouldFocusRef = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();

  useEffect(() => {
    if (!shouldFocusRef.current) return;
    shouldFocusRef.current = false;
    summaryRef.current?.focus();
  }, [failedAttempt]);

  const fields: FieldName[] = isSignUp
    ? ["name", "email", "password"]
    : ["email", "password"];

  const change = (field: FieldName, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((current) => ({ ...current, [field]: validateField(field, value) }));
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors: FieldErrors = {};
    for (const field of fields) {
      const message = validateField(field, values[field]);
      if (message) errors[field] = message;
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError("There is a problem");
      shouldFocusRef.current = true;
      setFailedAttempt((count) => count + 1);
      return;
    }

    setFormError(null);
    setBusy(true);
    try {
      if (isSignUp) await register(values.name.trim(), values.email.trim(), values.password);
      else await login(values.email.trim(), values.password);
      if (returnTo) router.history.replace(returnTo);
      else await navigate({ to: isSignUp ? "/workspaces" : "/home" });
    } catch (cause) {
      const fallback = isSignUp ? "Unable to create account" : "Unable to sign in";
      setFormError(
        cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : fallback,
      );
      if (cause instanceof ApiError && cause.code === "validation_error") {
        const serverErrors: FieldErrors = {};
        for (const detail of cause.details) {
          const field = detail.field.split(".")[0] as FieldName;
          if (fields.includes(field)) serverErrors[field] = detail.message;
        }
        setFieldErrors(serverErrors);
      }
      shouldFocusRef.current = true;
      setFailedAttempt((count) => count + 1);
    } finally {
      setBusy(false);
    }
  };

  const fieldMessages = (Object.entries(fieldErrors) as [FieldName, string][]).filter(
    ([, message]) => Boolean(message),
  );
  const summaryItems: [string, string][] = fieldMessages.length
    ? fieldMessages
    : formError
      ? [["form", formError]]
      : [];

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
              ? "email"
              : field === "name"
                ? "name"
                : isSignUp
                  ? "new-password"
                  : "current-password"
          }
          required
          minLength={field === "password" ? 8 : undefined}
          value={values[field]}
          onChange={(event) => change(field, event.target.value)}
          onBlur={() =>
            setFieldErrors((current) => ({
              ...current,
              [field]: validateField(field, values[field]),
            }))
          }
          aria-invalid={Boolean(fieldErrors[field])}
          aria-describedby={fieldErrors[field] ? `${field}-error` : undefined}
          placeholder={placeholder}
          className="pointer-coarse:min-h-11"
        />
        <FieldError id={`${field}-error`}>{fieldErrors[field]}</FieldError>
      </Field>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={isSignUp ? "Create your account" : "Sign in"} />

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {summaryItems.length > 0 ? (
          <Alert
            variant="destructive"
            ref={summaryRef}
            tabIndex={-1}
            aria-labelledby="auth-error-title"
          >
            <AlertTitle id="auth-error-title">There is a problem</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 list-disc pl-5">
                {summaryItems.map(([field, message]) => (
                  <li key={field}>
                    {field === "form" ? (
                      message
                    ) : (
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto p-0"
                        onClick={() => document.getElementById(field)?.focus()}
                      >
                        {message}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup>
          {isSignUp ? renderField("name", "text", "Name", "Jordan Lee") : null}
          {renderField("email", "email", "Email", "jordan@example.com")}
          {renderField("password", "password", "Password", isSignUp ? "At least 8 characters" : "Enter your password")}
        </FieldGroup>

        <Button type="submit" size="default" disabled={busy} aria-busy={busy}>
          {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
          {isSignUp ? "Sign up" : "Sign in"}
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
