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

Registration grants immediate access and creates the first workspace. Existing invitation links remain the way invitees prove possession of the invitation. The legacy `/validate` URL redirects to sign-in or the signed-in dashboard. Email verification is outside this release.

## Authorization Model

**Deny by default.** Check server-side on every request and Socket.IO join.

### Roles

| Scope | Roles | Notes |
|---|---|---|
| Workspace | Owner, Admin, Member, Viewer | Owner full; Admin limited (no owner transfer/delete unless explicit) |
| Project | Project Manager, Member, Viewer | Scoped to project membership |
| Team | Team Lead, Team Member | Supplements, does not replace workspace/project permissions |

### Current workspace and project rules

The December 5 release decision retains the shipped role and membership rules in the table below. Workspace invitation and role change controls offer Admin (`ADMIN`) and Member (`EMPLOYEE`). A project uses a separate optional explicit grant. Existing Viewer memberships remain read-only where workspace and project access allow reading.

| Workspace/project PRD question | Release policy |
|---|---|
| OQ-01 · Workspace administrators | An owner can appoint multiple admins. A membership holds one workspace role. |
| OQ-02 · Project Managers and teams | An active explicit project-manager grant allows creating another project in the workspace, including that project’s initial team. Standalone team creation and management follow the workspace role and team-lead rules. |
| OQ-03 · Team Leads and invitations | A team lead can manage the team roster from eligible active workspace members. Workspace invitations require Owner or Admin. A team association does not grant private project access. |
| OQ-04 · Workspace member removal | The workspace membership is marked removed. The active workspace membership check blocks inherited project and team access, including Socket.IO joins. The membership change is recorded. |
| OQ-05 · Project access removal | The explicit project grant is marked removed. An eligible workspace member can still access workspace-visible projects through workspace policy. The grant change leaves the workspace team roster intact. |
| OQ-06 · Admin creation | Workspace admins can create projects and teams. Workspace role changes are owner-only. Admins can remove regular members. |
| OQ-07 · Reassignment | Task writers can assign or clear an individual assignee. A new assignee needs an eligible team membership and project access. The task always has an accountable team. |
| OQ-08 · Invitation lifecycle | Invitations expire after 48 hours by default. Pending invitations can be revoked or resent. Resend replaces the credential, and successful acceptance consumes the invitation. |
| OQ-09 · Required create fields | A workspace and team need a name. A project needs a name and one existing or new initial team. A task needs a title, column, and eligible team. |
| OQ-10 · Role combinations | A workspace membership and project grant each hold one role in their scope. Team roles are assigned separately. |

Project managers can create teams and manage rosters from the project. A new project team belongs to that project and cannot be attached elsewhere. An existing workspace team can be attached if it has no other project. Legacy teams already shared across projects keep their stored associations.

Task access requires both project access and active membership in the task’s team. Team membership grants no workspace or project access. Project managers can manage a team without joining it. Creating, moving, editing, or deleting its tasks still requires team membership and the appropriate project permission. An individual assignee must belong to the task’s team and have project access. Reassign or clear active tasks before removing their assignee from the team.

The creator starts as the project manager and leads any new team they create. Give another team member the lead role before removing or changing the last lead. Project managers and team leads can invite people who already have access to the project. The recipient accepts from Notifications. Acceptance rechecks project access and adds the recipient to the team in the same transaction. Pending invitations can be cancelled from the team page.

Viewers can read discussions on tasks they can access. Comment creation, editing, and deletion require task write access, and editing or deleting a comment requires authorship.

Invitees with an existing account sign in with the invited address and accept the link. New invitees complete their profile and set a password during activation. Self-service password recovery requires a separate product scope decision.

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
