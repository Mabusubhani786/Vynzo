# Vynzo Security & Permissions

Grounded in PRD sections 3,7,10 and Tech Stack sections 4,9.

## Security Baseline

- Validate all inputs with Zod (body/params/query). Reject unknown/invalid data.
- Hash passwords with bcryptjs secure cost; never log or return secrets.
- Access tokens short-lived; refresh tokens persisted, hashed, rotated, revocable.
- Refresh in HTTP-only SameSite cookie; access token in Authorization header/memory as chosen - never localStorage for sensitive tokens.
- Rate limit auth/sensitive endpoints (`@fastify/rate-limit`).
- Helmet, strict CORS allowlist, secure headers.
- Structured Pino logs with redaction; no tokens/passwords/private payloads.
- No stack traces/internal errors in API responses.

## Authentication

| Flow | Rule |
|---|---|
| Register | Validate email/password/name; unique normalized email; hash password |
| Login | Generic invalid-credentials response; create persisted refresh session |
| Refresh | Verify refresh session not revoked/expired; rotate token; detect reuse -> revoke family |
| Logout | Revoke current refresh session; clear cookie |
| Protected route | Require valid access token; resolve active user/session state |

## Authorization Model

**Deny by default.** Check server-side on every request and Socket.IO join.

### Roles

| Scope | Roles | Notes |
|---|---|---|
| Workspace | Owner, Admin, Member, Viewer | Owner full; Admin limited (no owner transfer/delete unless explicit) |
| Project | Project Manager, Member, Viewer | Scoped to project membership |
| Team | Team Lead, Team Member | Supplements, does not replace workspace/project permissions |

### Policy Evaluation Order

1. Authenticate actor.
2. Load resource and tenant context.
3. Verify active workspace membership.
4. Verify project/group access if applicable.
5. Check role/action matrix.
6. Return 403/404-safe response on deny.

### Key Rules

- Workspace/project isolation: no cross-workspace access by ID guessing.
- Removed member loses access on next request and live connection reauth.
- Invitation accept only for intended identity/email; token single-use, hashed, expiring.
- Task Team is required; Team must be active and associated with project.
- Task assignee must be eligible project member; assignee must satisfy team assignment policy.
- Team membership != project access.
- UI hides/disables unauthorized actions, but server enforces.

## API Security Checklist

- [ ] AuthN on protected endpoints.
- [ ] AuthZ before data access/mutation.
- [ ] Zod schema validation.
- [ ] Rate limits on auth/invite/sensitive routes.
- [ ] 409 for stale version/conflicts; no silent overwrite.
- [ ] No private IDs/data in logs/events to unauthorized users.
- [ ] Socket.IO handshake auth + room join authZ.
- [ ] File uploads (later): size/type allowlist, authZ, object storage, no executable serve.

## Threats to Mitigate

| Threat | Mitigation |
|---|---|
| IDOR | Resource-scoped authZ checks; never trust client IDs alone |
| Token theft/reuse | Short access TTL, hashed refresh, rotation, reuse detection, HTTP-only cookie |
| Brute force | Rate limit + generic auth errors |
| XSS | React escaping, sanitize rich text later, CSP in deployment phase |
| CSRF | SameSite cookies + Bearer access token pattern; verify cookie flows |
| Data leak | Envelope discipline, no stack traces, redact logs, scoped events |
| Mass assignment | Zod whitelist schemas; ignore unknown fields |