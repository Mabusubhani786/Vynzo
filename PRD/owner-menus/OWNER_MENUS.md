# Owner Menus

**Document type:** Derived requirements reference
**Prepared:** 26 November 2026
**Scope:** Menus and actions available to the Owner role
**Status:** Derived from the two PRDs below. This file adds no new product rule.

## Sources

| ID | File | Sections used |
| --- | --- | --- |
| PRD-A | [`../workspace_project_team_task_prd.md`](../workspace_project_team_task_prd.md) | §4 roles, §5 information architecture, §6 FR-01–FR-03, §7 Journey A, §10 access matrix, §13 acceptance criteria |
| PRD-B | [`../Vynzo_PRD.md`](../Vynzo_PRD.md) | §3 roles and permission matrix, §4 navigation and screens, §5 functional requirements, §6 flows, §12 MVP scope |

## How to read this file

- **Both** — confirmed or described in both PRDs.
- **PRD-B only** — described in PRD-B; PRD-A marks it TBD or does not state it.
- **PRD-A only** — stated in PRD-A; PRD-B does not state it for Owner.
- **Conflict** — the two PRDs disagree. Resolve before implementing the menu.

Menu labels follow PRD-B §4.2 "Main navigation" and §4.3 "Primary screens". PRD-A provides the hierarchy labels; PRD-B provides the navigation labels.

## Owner menu map

### Account

| Menu / action | Status | Basis |
| --- | --- | --- |
| Sign up / register | Both | PRD-A §6 FR-01; PRD-B §6 Flow 1 |
| Verify email | PRD-A only | PRD-A §6 FR-01, §13 AC 1. PRD-B does not require email verification. |
| Complete profile | PRD-A only | PRD-A §6 FR-01, §13 AC 7; PRD-B has profile update, not a separate completion step |
| Sign in / sign out | Both | PRD-A §6 FR-01; PRD-B §5.1 |
| Profile and account settings | Both | PRD-A §6 FR-01 (profile information); PRD-B §4.2, §4.3 screen 12 |

### Workspace switcher and workspace dashboard

| Menu / action | Status | Basis |
| --- | --- | --- |
| Workspace switcher | Both | PRD-A §3.1 "multiple Workspaces per user", §6 FR-04; PRD-B §4.2, §5.2 |
| Workspace dashboard / view workspaces | Both | PRD-A §6 FR-02 "view Workspaces they own"; PRD-B §4.2, §5.2 |
| Create workspace | Both | PRD-A §6 FR-02, §10 "Create Workspace: Confirmed"; PRD-B §3.3, §5.2 |
| Edit workspace settings | PRD-B only | PRD-B §3.1 "full control over workspace settings", §3.3. PRD-A §10 does not list workspace settings. |

### Workspace settings > Members

| Menu / action | Status | Basis |
| --- | --- | --- |
| View workspace members | PRD-B only | PRD-B §3.3, §5.2. PRD-A §10 marks Owner "Manage Workspace members" TBD; Admin is the stated actor in PRD-A §6 FR-04. |
| Invite workspace members | PRD-B only | PRD-B §3.3, §5.3, §6 Flow 3. PRD-A assigns invitations to Admin (§6 FR-04, FR-11). |
| Remove workspace members | PRD-B only | PRD-B §3.1, §3.3, §6 Flow 10. PRD-A has no removal rule for Owner. |
| Assign workspace Admin | PRD-A only | PRD-A §4, §6 FR-03, §7 Journey A, §10 "Assign Workspace Admin: Confirmed". PRD-B says Owner appoints or removes administrators (§3.1) but has no separate Admin role menu. |
| Change member role | PRD-B only | PRD-B §6 Flow 10; PRD-A leaves role-combination rules TBD (§4.1, OQ-10). |

### Workspace > Projects

| Menu / action | Status | Basis |
| --- | --- | --- |
| View permitted projects | Both | PRD-A §6 FR-05 "accessible according to membership and permission rules"; PRD-B §3.3, §4.2 |
| Create project | PRD-B only | PRD-B §3.1 "can manage all projects", §3.3 "Create projects: Yes", §6 Flow 4. PRD-A §10 marks Owner "Create Project" TBD and leaves the actor unresolved (§6 FR-05). |
| Manage assigned projects | PRD-B only | PRD-B §3.1, §3.3. PRD-A marks "Manage Project members" TBD for Owner. |
| Project members management | PRD-B only | PRD-B §5.4, §8.2. PRD-A §6 FR-06 actor is "authorized user; exact authorization to be finalized". |

### Project > Teams

| Menu / action | Status | Basis |
| --- | --- | --- |
| View project teams | Both | PRD-A §5 information architecture, §6 FR-07; PRD-B §4.1, §5.5 |
| Create / associate team | PRD-B only | PRD-B §5.5, §6 Flow 4, §7.2. PRD-A §10 marks "Create Team" TBD for all roles. |
| Manage team members | PRD-B only | PRD-B §5.5, §6 Flow 10 pattern. PRD-A §10 marks "Manage Team members" TBD. |

### Project > Board

| Menu / action | Status | Basis |
| --- | --- | --- |
| View board and columns | Both | PRD-A §5 information architecture; PRD-B §4.2, §5.7, §5.8 |
| Create / rename / reorder / delete columns | PRD-B only | PRD-B §5.7. PRD-A excludes board columns from scope (§3.2). |
| Create task | **Conflict** | PRD-A §10 "Create Task: Not confirmed" for Owner and §6 FR-09 limits creation to Project Manager and Team Lead. PRD-B §3.3 "Create tasks: Yes" for Owner. |
| Edit / move / delete task | PRD-B only | PRD-B §3.3, §5.8, §5.9. PRD-A does not define task status, movement, or editing. |
| Assign task | **Conflict** | PRD-A §10 "Assign one Task member: TBD" for Owner and §6 FR-10 limits assignment to PM/TL during creation. PRD-B §3.3 "Create tasks: Yes" plus §5.8 allows assignment by authorized users. |
| Select accountable Team on a task | PRD-B only | PRD-B §5.6, §7.4. PRD-A §6 FR-10 requires the assignee to belong to the Team, but has no Team-owner field. |

### Notifications

| Menu / action | Status | Basis |
| --- | --- | --- |
| Notification center / mark as read | PRD-B only | PRD-B §4.2, §4.3 screen 11, §5.12. PRD-A excludes notifications beyond invitation email (§3.2). |

### Activity

| Menu / action | Status | Basis |
| --- | --- | --- |
| View project activity | PRD-B only | PRD-B §3.3, §5.13, §6 Flow 12. PRD-A excludes activity history (§3.2). |

### Supporting screens, not menu entries

| Screen | Status | Basis |
| --- | --- | --- |
| Invitation acceptance | Both | PRD-A §6 FR-11; PRD-B §4.3 screen 5, §6 Flow 3 |
| Access denied / not found | PRD-B only | PRD-B §4.3 screen 14, §11 |
| Workspace onboarding | PRD-B only | PRD-B §4.3 screen 2, §6 Flow 1 |

## Decisions needed before menu rollout

1. **Task creation for Owner.** PRD-A says not confirmed; PRD-B says Yes. Pick one before showing or hiding "Create task" for Owner.
2. **Task assignment for Owner.** PRD-A leaves it TBD and restricts it to PM/TL; PRD-B allows authorized members. Pick one.
3. **Workspace member management.** PRD-A gives it to Admin; PRD-B gives Owner full control. Decide whether Owner manages members directly or only through an appointed Admin.
4. **Workspace Admin assignment.** PRD-A requires an explicit per-workspace Admin assignment. PRD-B only says Owner appoints or removes administrators. Decide whether the menu is "Assign Admin" or "Administrators".
5. **Project and Team creation actor.** PRD-A leaves both TBD. PRD-B allows Owner. Confirm whether Owner sees these actions directly.
6. **Role vocabulary.** PRD-A lists Owner, Admin, Project Manager, Team Lead, Employee. PRD-B lists Owner, Admin, Project Manager, Member, Viewer. Align labels shown in role menus.
7. **Task assignee count.** PRD-A requires exactly one assignee. PRD-B makes individual assignee optional and requires one accountable Team. Pick one model.

## Maintenance rule

When either source PRD changes, update the affected row above and add a change-log entry. Keep the status column aligned with the source text; do not promote a TBD or PRD-B-only item to Both without a source change.

UI visibility follows server authorization. Hiding a menu item is never a substitute for the backend access check required by PRD-A §6 FR-12 and PRD-B §3.2.

## Change log

| Date | Change |
| --- | --- |
| 26 November 2026 | Initial menu map derived from both PRDs. |
