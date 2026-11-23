import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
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
      await navigate({ to: "/home" });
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

  const renderField = (field: FieldName, type: string, label: string, placeholder?: string) => (
    <div className="vynzo-field">
      <label htmlFor={field} className="vynzo-label">
        {label}
      </label>
      <Input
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
        className="vynzo-input"
      />
      {fieldErrors[field] ? (
        <p id={`${field}-error`} className="vynzo-error">
          {fieldErrors[field]}
        </p>
      ) : null}
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="vynzo-page-title">{isSignUp ? "Create your account" : "Welcome back"}</h1>
        <p className="vynzo-subtitle">
          {isSignUp
            ? "Start planning and tracking work with your team."
            : "Sign in to continue to your workspace."}
        </p>
      </div>

      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {summaryItems.length > 0 ? (
          <div
            ref={summaryRef}
            role="alert"
            tabIndex={-1}
            aria-labelledby="auth-error-title"
            className="vynzo-error-summary"
          >
            <p id="auth-error-title" className="font-semibold">
              There is a problem
            </p>
            <ul className="mt-1 list-disc pl-5">
              {summaryItems.map(([field, message]) => (
                <li key={field}>
                  {field === "form" ? (
                    message
                  ) : (
                    <a
                      href={`#${field}`}
                      className="vynzo-link"
                      onClick={(event) => {
                        event.preventDefault();
                        document.getElementById(field)?.focus();
                      }}
                    >
                      {message}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {isSignUp ? renderField("name", "text", "Name", "John Doe") : null}
        {renderField("email", "email", "Email", "m@example.com")}
        {renderField("password", "password", "Password")}

        <Button type="submit" disabled={busy} className="vynzo-btn">
          {busy ? (isSignUp ? "Creating account..." : "Signing in...") : isSignUp ? "Sign up" : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {isSignUp ? "Already have an account? " : "Don't have an account? "}
        <Link
          to={isSignUp ? "/sign-in" : "/sign-up"}
          className="vynzo-link"
        >
          {isSignUp ? "Sign in" : "Sign up"}
        </Link>
      </p>
    </div>
  );
}
