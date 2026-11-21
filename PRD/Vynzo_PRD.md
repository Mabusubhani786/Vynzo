# Vynzo --- Product Requirements Document (PRD)

**Document type:** Product Requirements Document\
**Product:** Vynzo\
**Version:** 1.1\
**Status:** MVP Definition\
**Delivery target:** Two-day MVP, with clearly defined post-MVP
capabilities\
**Audience:** Product, design, engineering, QA, and project stakeholders

------------------------------------------------------------------------

## 1. Product Overview

### 1.1 Product summary

Vynzo is a collaborative project-management application that helps
teams plan projects, organize work, assign responsibilities, and track
progress through shared Kanban boards.

A workspace contains members and projects. Each project has a board made
up of ordered columns. Columns contain tasks. Team members can create
and manage tasks, move work through a workflow, discuss tasks, and see
changes made by other members without manually refreshing the board.

### 1.2 Product vision

Provide small teams with a clear, reliable shared workspace where
everyone understands:

-   What work needs to be done.
-   Who is responsible for each task.
-   What is currently in progress.
-   What is blocked, overdue, or complete.
-   What has changed and who changed it.

### 1.3 Product value

Vynzo should reduce fragmented task tracking, improve ownership and
visibility, and make team collaboration easier through a shared and
continuously updated view of project work.

### 1.4 Product principles

1.  **Clarity:** Users should understand project status and task
    ownership at a glance.
2.  **Low friction:** Common actions should require as few steps as
    practical.
3.  **Shared truth:** All members should see a consistent, persisted
    view of project work.
4.  **Accountability:** Important changes should be attributable to a
    user and timestamp.
5.  **Least privilege:** Users should only be able to access and modify
    resources they are permitted to use.
6.  **Resilience:** Temporary connectivity problems should not silently
    lose user changes.

------------------------------------------------------------------------

## 2. Goals and Non-Goals

### 2.1 MVP goals

The MVP must allow a user to:

-   Register, sign in, sign out, and manage a basic profile.
-   Create and manage a workspace.
-   Invite people to a workspace and manage membership.
-   Create and manage projects within a workspace.
-   Open a project board and manage its workflow columns.
-   Create, view, edit, assign, prioritize, and delete tasks.
-   Move and reorder tasks on a board.
-   Collaborate with other project members through comments.
-   See relevant board changes made by other users in near real time.
-   Enforce role- and resource-based permissions.
-   View basic project progress and recent activity.

### 2.2 Success outcomes

The MVP is successful when:

-   A new user can create a workspace and reach a usable project board
    without assistance.
-   A workspace owner can invite another user and grant an appropriate
    role.
-   Authorized members can create and update tasks.
-   Two users viewing the same board see persisted changes made by the
    other user without a manual refresh.
-   Unauthorized users cannot access another workspace's or project's
    private data by changing a URL or request.
-   Task movement preserves the correct column and ordering after
    refresh.
-   Important task changes are reflected in the activity history.
-   The core user journeys can be completed without critical errors.

### 2.3 Non-goals for the MVP

The following are intentionally excluded from the two-day MVP:

-   Billing, subscriptions, invoices, and payment processing.
-   Enterprise single sign-on.
-   Complex custom workflow automation.
-   Advanced sprint planning and backlog management.
-   Gantt charts, resource capacity planning, and time tracking.
-   Native mobile applications.
-   External integrations and public APIs.
-   Advanced reporting and configurable analytics.
-   Offline-first editing and automatic conflict merging.
-   Complex file storage and document collaboration.
-   Microservice-level organizational or deployment complexity.

These may be considered for later releases after validating the core
product.

------------------------------------------------------------------------

## 3. Users, Roles, and Access Model

### 3.1 User types

**Workspace Owner** - Creates the workspace. - Has full control over
workspace settings and membership. - Can appoint or remove
administrators. - Can manage all projects in the workspace.

**Workspace Admin** - Manages workspace members and invitations. - Can
create and manage projects. - Can manage workspace-level settings except
ownership transfer or workspace deletion, unless explicitly granted.

**Project Manager** - Manages projects to which they have access. - Can
manage project members, boards, columns, and tasks. - Can assign work
and monitor project progress.

**Member** - Views projects they are allowed to access. - Creates and
updates tasks within permitted projects. - Comments on tasks and
collaborates with the team.

**Viewer** - Has read-only access to permitted projects and boards. -
Cannot create, edit, move, assign, or delete tasks. - Cannot change
project or workspace settings.

### 3.2 Permission principles

-   A role is meaningful only within its scope. Workspace membership and
    project membership must be evaluated separately.
-   Every protected operation must be authorized on the server, not only
    hidden in the interface.
-   A user must be an active member of the relevant workspace and have
    access to the relevant project before accessing its private data.
-   The system must deny access by default when membership or permission
    cannot be verified.
-   Removing a member must revoke their access to the affected workspace
    and projects.
-   The interface should hide or disable unavailable actions, but this
    is supplementary to server-side authorization.

### 3.3 MVP permission matrix

  Capability                   Owner     Admin   Project Manager                          Member          Viewer
  -------------------------- ------- --------- ----------------- ------------------------------- ---------------
  View workspace                 Yes       Yes         If member                       If member       If member
  Edit workspace settings        Yes   Limited                No                              No              No
  Invite workspace members       Yes       Yes                No                              No              No
  Remove workspace members       Yes       Yes                No                              No              No
  Create projects                Yes       Yes               Yes                              No              No
  Manage assigned projects       Yes       Yes               Yes                         Limited              No
  View permitted boards          Yes       Yes               Yes                             Yes             Yes
  Create tasks                   Yes       Yes               Yes                             Yes              No
  Edit tasks                     Yes       Yes               Yes   Yes, subject to project rules              No
  Move tasks                     Yes       Yes               Yes                             Yes              No
  Delete tasks                   Yes       Yes               Yes                   No by default              No
  Comment on tasks               Yes       Yes               Yes                             Yes   No by default
  View activity                  Yes       Yes               Yes                             Yes             Yes

**Permission note:** The exact scope of "limited" project management
should be made explicit in implementation rules. The MVP should prefer a
small, predictable permission set over a large, ambiguous matrix.

------------------------------------------------------------------------

## 4. Product Structure and Information Architecture

### 4.1 Main hierarchy

``` text
Vynzo
└── User Account
    └── Workspace
        ├── Workspace Members
        ├── Teams
        │   └── Team Members
        ├── Invitations
        └── Projects
            ├── Project Overview
            ├── Project Members
            ├── Project Teams
            │   └── Team Memberships
            ├── Board
            │   ├── Columns
            │   └── Tasks
            │       ├── Comments
            │       ├── Labels
            │       └── Activity
            └── Project Activity
```

### 4.2 Main navigation

The authenticated application should provide:

-   Workspace switcher.
-   Workspace dashboard.
-   Projects list.
-   Current project and board navigation.
-   Notifications.
-   User profile and account settings.
-   Workspace settings for authorized users.

### 4.3 Primary screens

1.  Registration and sign-in.
2.  Workspace onboarding.
3.  Workspace dashboard.
4.  Workspace member management.
5.  Invitation acceptance.
6.  Project list.
7.  Project creation and editing.
8.  Project overview.
9.  Kanban board.
10. Task details panel or dialog.
11. Notification center.
12. Profile and account settings.
13. Workspace settings.
14. Access-denied and not-found states.

------------------------------------------------------------------------

## 5. Functional Requirements

## 5.1 Account and Authentication

### Description

Users must be able to create and securely access an account.

### Requirements

-   The system must allow a user to register with the required account
    details.
-   The system must validate required fields and input formats.
-   The system must prevent duplicate accounts using the selected unique
    account identifier.
-   The system must allow registered users to sign in and sign out.
-   The system must provide a secure authenticated session.
-   The system must support session renewal and expiration.
-   The system must allow users to view and update basic profile
    information.
-   The system must provide clear feedback for invalid credentials,
    expired sessions, and validation errors.
-   Protected screens and actions must require authentication.
-   Signing out must invalidate the user's active session according to
    the session policy.

### Acceptance criteria

-   A valid user can register and sign in.
-   Invalid credentials do not grant access.
-   An unauthenticated user cannot access protected workspace or project
    information.
-   An expired or invalid session is handled safely.
-   A signed-out user cannot continue using protected actions.

## 5.2 Workspace Management

### Description

A workspace is the top-level team environment that contains members and
projects.

### Requirements

-   An authenticated user must be able to create a workspace.
-   The creator becomes the workspace owner.
-   A workspace must have a name and may have a description and image.
-   Authorized users must be able to update workspace details.
-   Users must be able to view workspaces they belong to.
-   Users must be able to switch between their workspaces.
-   Authorized users must be able to view the member list.
-   Authorized users must be able to remove members.
-   The system must prevent unauthorized users from discovering or
    accessing private workspace information.

### Acceptance criteria

-   A user can create a workspace and is assigned as its owner.
-   A workspace appears only to its active members.
-   A user can switch between accessible workspaces.
-   A removed member loses access to workspace resources.
-   A user cannot modify a workspace they do not administer.

## 5.3 Invitations and Membership

### Description

Workspace administrators must be able to invite people to collaborate.

### Requirements

-   An authorized user must be able to invite a person using their email
    address.
-   The inviter must select an allowed workspace role.
-   The invitation must have a unique, non-guessable acceptance token.
-   Invitations must have an expiration policy.
-   The system must prevent duplicate active invitations for the same
    workspace and email address.
-   The invited person must be able to accept a valid invitation.
-   The invited person must authenticate or create an account before
    joining.
-   The system must reject expired, revoked, already-used, or invalid
    invitations.
-   Authorized users must be able to revoke pending invitations.
-   The member list must show each member's role and membership status.

### Acceptance criteria

-   An authorized administrator can create an invitation.
-   A valid invitation can be accepted only by the intended account or
    email identity.
-   An expired or revoked invitation cannot be accepted.
-   Accepting an invitation creates the correct workspace membership and
    role.
-   Revoking an invitation prevents later acceptance.

## 5.4 Project Management

### Description

Projects organize related work within a workspace.

### Requirements

-   Authorized users must be able to create a project.
-   A project must have a name.
-   A project may include a description, start date, target date,
    status, and visibility setting.
-   Authorized users must be able to edit project information.
-   Authorized users must be able to archive or delete a project
    according to the project's lifecycle rules.
-   Users must be able to view projects they are permitted to access.
-   Project managers must be able to manage project membership.
-   The project overview must show basic project information and
    progress.
-   A project must belong to exactly one workspace.

### Acceptance criteria

-   A project can be created inside an accessible workspace by an
    authorized user.
-   A project cannot be accessed by a user without project access.
-   Project information remains consistent after refresh.
-   Archived projects are clearly distinguished and do not appear as
    active work by default.

## 5.5 Team Management (Groups)

### Description

Teams are working units within a workspace and project. They organize people around a department, function, squad, delivery stream, or project responsibility. **Every project must have at least one Team, and every task must belong to a Team.** Team-based task management keeps clear accountability while allowing optional individual assignment.

### Team model

- A workspace may contain reusable teams.
- **Every project must have at least one active Team.** Project creation must create or associate an initial Team before the project becomes usable.
- A project may use one or more workspace teams, and may optionally create project-specific teams where permitted.
- A team has a name, optional description, membership, and active status.
- A user may belong to multiple teams.
- Team membership does not automatically grant access to every project. Project access must still be checked.
- A team must belong to one workspace. A project-specific team must also be scoped to its parent project.
- A team must not contain users who are not active members of its workspace.
- Removing a user from a team must not silently delete tasks, comments, or historical activity created by that user.
- A project cannot remove/archive its last active Team while active tasks or active project state require it; the system must require a replacement Team or explicit project archive flow.

### Requirements

- Authorized workspace users must be able to create, rename, archive, and manage teams.
- Authorized users must be able to add or remove team members.
- Users must be able to view teams they are permitted to see.
- Project managers must be able to associate eligible teams with a project and manage project teams.
- Project creation must require/select an initial Team (or create a default Team).
- Project boards must support filtering and grouping tasks by team.
- **Task creation and editing must require assignment to an eligible Team.**
- A task may have one accountable Team and, optionally, one individual assignee.
- The interface must distinguish team ownership from individual assignment.
- A team view must show the team's assigned tasks, subtasks, members, and progress.
- Team membership changes must be reflected in access checks and live collaboration authorization.
- Team ownership must not bypass project-level access restrictions.

### Team roles

The MVP should keep team roles simple:

- **Team Lead:** Can coordinate team work and manage team task assignments within projects where the team is authorized.
- **Team Member:** Can view team work and perform task actions allowed by their project permissions.

Team roles supplement, but do not replace, workspace and project permissions.

### Acceptance criteria

- An authorized user can create a team within a workspace.
- An authorized user can add eligible workspace members to a team.
- A project manager can associate a team with a project.
- **Project creation creates/associates at least one Team.**
- **A task cannot be created or saved without an eligible Team.**
- Team members can see team work only when they also have access to the relevant project.
- Removing a member from a team updates future access and assignment eligibility without deleting historical records.

## 5.6 Team-Based Task Management and Subtasks

### Description

Vynzo must support work organized at both the project level and the team level. **Every project must have at least one Team, and every task must belong to exactly one Team.** A project can contain multiple teams, and each team owns tasks. A parent task can be decomposed into subtasks so that a larger deliverable can be distributed within or across eligible teams while retaining a single progress view.

### Task ownership model

Each task must support:

- **Project:** The project to which the task belongs.
- **Team owner:** The Team accountable for delivery (required).
- **Individual assignee:** The person currently responsible for the next action, when applicable.
- **Reporter:** The user who created the task.
- **Parent task:** The parent task, if this task is a subtask.
- **Status and priority:** The current workflow state and urgency.
- **Position:** The task's order within its board column.

A task must be assigned to a Team. A task may also have an individual assignee within that Team context. The product must clearly communicate team accountability and individual responsibility.

### Subtask requirements

- Authorized users must be able to create subtasks from a parent task.
- A subtask must belong to the same project as its parent task.
- A subtask must inherit the parent task's project access boundary.
- A subtask must be assigned to an eligible Team (required), and may also have an individual assignee.
- A parent task may contain multiple subtasks.
- The MVP should support one level of subtasks. Deeper nesting may be introduced later only if it does not create confusing progress or permission behavior.
- Each subtask must have its own title, status, priority, team, assignee, due date, and activity history as appropriate.
- Users must be able to edit, move, complete, and delete subtasks subject to permissions.
- A subtask must not be moved to another project independently of its parent.
- The parent task must display subtask completion progress.
- The system must show the number of completed and total subtasks.
- The system must not automatically mark a parent task Done merely because all subtasks are complete unless the product explicitly enables that rule. For the MVP, completion should be suggested or reflected as a prompt, not silently applied.
- Deleting a parent task must follow an explicit policy for its subtasks. The MVP should use a confirmation step and delete or archive the hierarchy consistently.
- Team-level views must include both directly assigned tasks and relevant subtasks, without double-counting the same work.

### Team task views

Users with project access must be able to view team work through:

- Team task list.
- Team Kanban filter.
- Tasks grouped by status.
- Tasks grouped by assignee.
- Tasks with no individual assignee (but still owned by a Team).
- Overdue team tasks.
- Parent tasks with incomplete subtasks.
- Team workload and completion summary.

### Team progress rules

- Team progress must be calculated from a clearly defined set of in-scope work items.
- A task assigned to a team counts once in that team's workload.
- A subtask assigned to a team counts once in that team's workload.
- If a parent task is assigned to Team A and its subtasks are assigned to Team B, the system must not count the parent and all subtasks as equivalent independent deliverables in a single completion percentage.
- The MVP should calculate team completion using the team's assigned leaf work items (tasks without subtasks, plus subtasks) and display parent tasks as context.
- The interface must explain the denominator used for any progress percentage.
- Every task has a Team owner; there are no team-unassigned tasks.

### Acceptance criteria

- **Every project has at least one Team.**
- A project can have multiple participating teams.
- **A task must be assigned to a Team and may also have an individual assignee.**
- A parent task can have subtasks.
- A subtask can be assigned to a different eligible Team from the parent (when permitted by policy).
- A parent task displays accurate subtask completion counts.
- Team views show assigned tasks and subtasks without duplicate counting.
- Unauthorized users cannot access subtasks by guessing their identifiers.
- Changes to a subtask update relevant parent and team progress views.

## 5.7 Board and Column Management

### Description

Each project has a Kanban board containing ordered workflow columns.

### Default columns

-   To Do
-   In Progress
-   Review
-   Done

### Requirements

-   Each project must have one primary board in the MVP.
-   A board must contain one or more columns.
-   Authorized users must be able to create, rename, reorder, and delete
    columns.
-   A column must have a name and a defined position.
-   The system must prevent deletion of a non-empty column unless its
    tasks are moved or an explicit task-handling action is selected.
-   The board must display tasks grouped by column.
-   The board must preserve column order and task order after refresh.
-   The board must show a useful empty state when no tasks exist.
-   The board must indicate loading, error, and connectivity states.

### Acceptance criteria

-   A new project has the default columns.
-   Authorized users can add and reorder columns.
-   Column changes persist after refresh.
-   A non-empty column cannot be deleted in a way that loses tasks.
-   Users without management permission cannot change board structure.

## 5.8 Task Management

### Description

Tasks represent units of work within a project board.

### Task fields

  Field           Required   Description
  --------------- ---------- -------------------------------------
  Title           Yes        Short task name
  Description     No         Detailed context
  Column/status   Yes        Current workflow position
  Team            Yes        Accountable Team (Group) in the project
  Priority        No         Low, Medium, High, Critical
  Assignee        No         Responsible project member
  Reporter        System     User who created the task
  Due date        No         Target completion date
  Labels          No         Categories associated with the task
  Created date    System     Creation timestamp
  Updated date    System     Last update timestamp
  Version         System     Used to detect conflicting updates

### Requirements

-   Authorized users must be able to create tasks.
-   A task must belong to a project, a board column, and an eligible Team.
-   The task creator must be recorded.
-   Users with permission must be able to edit task fields.
-   Authorized users must be able to assign/reassign a task to an eligible Team.
-   Authorized users must be able to assign a task to an eligible project member.
-   The system must validate that the Team belongs to the project/workspace and the assignee is eligible.
-   Users must be able to change task priority and due date.
-   Authorized users must be able to delete tasks.
-   The task detail view must show its key fields and discussion.
-   The system must preserve task history where required by the activity policy.
-   The system must prevent access to tasks through unauthorized direct requests.

### Acceptance criteria

-   A valid task can be created and appears in the correct column.
-   Task changes persist after refresh.
-   A task can only be assigned to an eligible member.
-   Invalid or unauthorized updates are rejected.
-   Deleted tasks no longer appear in active board results.
-   The task reporter and timestamps are recorded correctly.

## 5.9 Drag-and-Drop and Task Ordering

### Description

Users must be able to move tasks between columns and reorder tasks
within a column.

### Requirements

-   An authorized user must be able to drag a task to another column.
-   An authorized user must be able to reorder a task within its current
    column.
-   The system must persist the destination column and task position.
-   The interface should update immediately using an optimistic
    interaction where appropriate.
-   If the save fails, the interface must restore the last confirmed
    state or clearly reconcile with the latest server state.
-   The system must handle two users moving or reordering tasks at
    approximately the same time.
-   The system must prevent a task from being moved into a board or
    project to which it does not belong.
-   The system must provide keyboard-accessible alternatives for
    essential drag-and-drop actions.

### Ordering rules

-   Each task has a position within its column.
-   Moving a task updates its column and destination position.
-   Reordering must not create ambiguous or duplicate ordering states.
-   The server is the source of truth for persisted ordering.
-   The system must define how it resolves stale updates and
    simultaneous moves.

### Acceptance criteria

-   A task can be moved between columns.
-   A task can be reordered within a column.
-   The new order remains after refresh.
-   Other connected users receive the confirmed change.
-   Failed or conflicting changes do not leave the board in a misleading
    state.

## 5.10 Comments and Collaboration

### Description

Members with access to a task must be able to discuss it.

### Requirements

-   Authorized users must be able to add comments to a task.
-   Each comment must record its author and creation time.
-   Users may edit or delete their own comments according to the comment
    policy.
-   Administrators may moderate comments only if this permission is
    explicitly granted.
-   Comments must be visible only to users who can access the parent
    task.
-   New comments should appear for other connected users without a
    manual refresh.
-   The interface must show useful empty, loading, and error states.

### Acceptance criteria

-   An authorized user can add a comment.
-   The comment appears in the task discussion with its author and
    timestamp.
-   Other authorized users see the new comment.
-   Unauthorized users cannot read or add comments to a private task.

## 5.11 Real-Time Board Synchronization

### Description

Users viewing the same board must receive relevant updates made by other
authorized users.

### Events to synchronize

-   Task created.
-   Task updated.
-   Task deleted.
-   Task moved.
-   Task reordered.
-   Column created.
-   Column updated.
-   Column reordered.
-   Column deleted.
-   Comment created.
-   Relevant membership or access changes.

### Requirements

-   The system must authenticate real-time connections.
-   A user must be authorized before joining a board's live update
    channel.
-   Live channels must be scoped to the relevant board or project.
-   The server must validate incoming actions and their payloads.
-   Mutations must be persisted and authorized before success events are
    broadcast.
-   Events must contain enough information for clients to identify the
    affected resource and update or refetch it.
-   Clients must handle reconnecting after temporary disconnection.
-   After reconnecting, clients must reconcile their local view with the
    persisted server state.
-   Clients must avoid applying the same event more than once where
    duplicate delivery is possible.
-   The system must not broadcast private task or workspace information
    to unauthorized users.
-   The interface must communicate connection or synchronization status
    when relevant.

### Event behavior

For a task movement:

1.  The client submits the task identifier, destination column, intended
    position, and expected version.
2.  The server authenticates the user.
3.  The server checks workspace and project access.
4.  The server checks task-level permissions and validates the
    destination.
5.  The server checks for stale or conflicting changes.
6.  The server persists the move.
7.  The server records the activity.
8.  The server broadcasts the confirmed change to authorized board
    participants.
9.  Connected clients update or reconcile their board state.

### Acceptance criteria

-   Two authorized users viewing the same board receive task changes
    without refreshing.
-   A user who is not authorized cannot join or receive private board
    events.
-   A failed mutation is not broadcast as a successful change.
-   A reconnecting client obtains the current persisted board state.
-   Duplicate events do not create duplicate tasks or comments.

## 5.12 Notifications

### Description

Users should be informed about relevant actions affecting their work.

### MVP notification events

-   A user is assigned to a task.
-   Someone comments on a task the user is involved in.
-   A user is mentioned, if mentions are included in the MVP.
-   A task assigned to a user is updated or moved, where relevant.
-   A user receives a workspace invitation.

### Requirements

-   Notifications must identify the event type, related resource, and
    time.
-   Users must be able to view their notifications.
-   Users must be able to mark a notification as read.
-   Users must not receive notifications for resources they cannot
    access.
-   Notification creation must be reliable and should not block the
    primary task action.
-   The system should prevent duplicate notifications for the same event
    and recipient.

### Acceptance criteria

-   Relevant events create notifications for the correct recipients.
-   A user can mark a notification as read.
-   Notification links open the relevant resource only when the user
    remains authorized.

## 5.13 Activity History

### Description

The system must provide an understandable record of important project
and task changes.

### Activities to record

-   Project created or updated.
-   Member invited, added, removed, or role changed.
-   Task created or deleted.
-   Task title, description, priority, assignee, or due date changed.
-   Task moved or reordered.
-   Comment added or deleted.
-   Column created, updated, reordered, or deleted.

### Requirements

-   Each activity must record the actor, action, affected resource, and
    timestamp.
-   Activity entries must be associated with the relevant workspace or
    project.
-   Activity history must be visible only to authorized users.
-   Activity entries should be human-readable.
-   The MVP may use a chronological activity feed with pagination.

### Acceptance criteria

-   Important actions produce an activity record.
-   Activity records identify who performed the action and when.
-   Unauthorized users cannot read private activity history.

## 5.14 Dashboard and Project Progress

### Description

The dashboard should help users understand their current work.

### MVP dashboard information

-   Workspaces available to the user.
-   Projects available to the user.
-   Total active tasks in a selected project.
-   Tasks grouped by status.
-   Tasks assigned to the current user.
-   Overdue tasks.
-   Recently updated tasks.
-   Recent project activity.

### Requirements

-   Dashboard data must respect the user's access permissions.
-   Counts must be based on persisted task state.
-   Empty states must guide users toward creating a workspace or
    project.
-   Dashboard information must be refreshed when relevant changes occur
    or when the user reloads the view.

### Acceptance criteria

-   Users see only information from accessible workspaces and projects.
-   Task counts reflect the current persisted state.
-   Empty dashboards provide a clear next action.

------------------------------------------------------------------------

## 6. End-to-End User Flows

This section defines the primary journeys that connect the product's
modules. Each flow should be implemented and tested as a complete user
experience.

## Flow 1 --- New User Registration and First Workspace

**Actor:** New user

**Precondition:** The user does not have an active account session.

**Main flow:**

1.  User opens Vynzo.
2.  User selects Sign Up.
3.  User enters the required account details.
4.  The system validates the submitted information.
5.  The system creates the account.
6.  The user is signed in or directed to sign in.
7.  The system displays the onboarding screen.
8.  The user selects Create Workspace.
9.  The user enters a workspace name and optional description.
10. The system creates the workspace.
11. The creator is assigned the Owner role.
12. The system creates a default project only if the onboarding
    experience explicitly offers that option; otherwise the user
    proceeds to the workspace dashboard.
13. The user sees the workspace dashboard and a clear next action to
    create a project.

**Alternative flows:**

-   If the account details are invalid, show field-level validation.
-   If the account already exists, explain how to sign in.
-   If workspace creation fails, preserve the entered form values and
    allow retry.
-   If the user leaves onboarding, the created account remains available
    and onboarding can resume.

**Postcondition:** The user has an account and owns a workspace.

## Flow 2 --- Sign In and Open an Existing Workspace

**Actor:** Registered user

**Precondition:** The user has an account and belongs to at least one
workspace.

**Main flow:**

1.  User opens Vynzo.
2.  User enters their credentials.
3.  The system validates the credentials.
4.  The system establishes an authenticated session.
5.  The system retrieves the user's accessible workspaces.
6.  If there is one workspace, the system may open it directly.
7.  If there are multiple workspaces, the user selects one.
8.  The system displays the workspace dashboard.
9.  The user selects a project.
10. The system checks project access and displays the project overview.

**Alternative flows:**

-   Invalid credentials produce a safe error message.
-   An expired session requires re-authentication.
-   A user with no workspaces sees an onboarding or create-workspace
    state.
-   A user whose membership has been revoked cannot access the former
    workspace.

**Postcondition:** The user is viewing an authorized workspace or
project.

## Flow 3 --- Invite a Team Member

**Actor:** Workspace Owner or Admin

**Precondition:** The actor is an active workspace member with
invitation permission.

**Main flow:**

1.  The actor opens Workspace Settings.
2.  The actor opens Members.
3.  The actor selects Invite Member.
4.  The actor enters the invitee's email address.
5.  The actor selects an allowed role.
6.  The system validates the actor's permission and the invitation
    details.
7.  The system creates a pending invitation with an expiration time.
8.  The system sends or exposes the invitation link through the
    configured delivery mechanism.
9.  The invitee opens the invitation.
10. The system validates the invitation token and expiration.
11. The invitee signs in or creates an account matching the intended
    identity.
12. The invitee accepts the invitation.
13. The system creates workspace membership with the selected role.
14. The workspace member list is updated.
15. The inviter and invitee receive appropriate confirmation.

**Alternative flows:**

-   An existing active member cannot be invited again.
-   A duplicate pending invitation is handled without creating multiple
    active invitations.
-   An expired or revoked invitation is rejected.
-   A user without invitation permission cannot create an invitation.
-   An administrator may revoke a pending invitation before acceptance.

**Postcondition:** The invitee is an active workspace member with the
intended role.

## Flow 4 --- Create a Project, Initial Team, and Open Its Board

**Actor:** Workspace Owner, Admin, or authorized Project Manager

**Precondition:** The actor has project-creation permission in the workspace.

**Main flow:**

1.  Actor opens the workspace dashboard.
2.  Actor selects Create Project.
3.  Actor enters project name, optional description/dates, and initial Team name (or selects an existing eligible workspace Team).
4.  Actor selects project visibility or membership settings where available.
5.  System validates the request, including that the project will have at least one active Team.
6.  System creates the project under the selected workspace.
7.  System creates/associates the initial Team and project-team association.
8.  System creates the project's primary board.
9.  System creates the default workflow columns: To Do, In Progress, Review, Done.
10. System assigns the creator the appropriate project management access.
11. System displays the project board or project overview.
12. Actor can begin adding tasks assigned to a Team.

**Alternative flows:**

-   Missing or invalid project name is rejected.
-   Missing initial Team or invalid Team association is rejected.
-   A user without project-creation permission is denied.
-   If initialization fails, the system must avoid leaving a project in a misleading partially initialized state; use an atomic/recoverable operation.

**Postcondition:** The project, its initial Team, and its default board are available to authorized users.

## Flow 5 --- Create and Assign a Task

**Actor:** Authorized project member

**Precondition:** The actor can access the project, the project has at least one eligible Team, and the actor can create tasks.

**Main flow:**

1.  Actor opens the project board.
2.  Actor selects Add Task in a column.
3.  Actor enters a title and optional description.
4.  Actor selects the required Team, and optional priority, assignee, and due date.
5.  System validates required fields, Team eligibility/association, and project membership of the assignee.
6.  System creates the task in the selected column with required Team ownership.
7.  System records the creator and timestamps.
8.  System records a task-created activity.
9.  The board displays the new task.
10. If an assignee was selected, the system creates a relevant notification.
11. Other authorized users viewing the board receive the task-created event.

**Alternative flows:**

-   A task title is required.
-   A Team is required; missing/invalid/ineligible Team is rejected.
-   An assignee outside the permitted project membership is rejected.
-   If the save fails, the interface communicates the error and does not present the task as persisted.
-   If the user loses permission during the operation, the server rejects the request.

**Postcondition:** The task exists in the selected column, belongs to an eligible Team, and is visible to authorized project members.

## Flow 6 --- Move and Reorder a Task

**Actor:** Authorized project member

**Precondition:** The actor can move tasks on the selected board.

**Main flow:**

1.  Actor opens a board.
2.  Actor drags a task within its column or to another column.
3.  The interface previews the intended position.
4.  The client submits the task identifier, destination column,
    position, and expected version.
5.  The server authenticates the actor.
6.  The server verifies workspace, project, board, and task access.
7.  The server validates the destination column and requested position.
8.  The server checks for a conflicting update.
9.  The server persists the new column and order.
10. The server increments the task version.
11. The server records an activity entry.
12. The server broadcasts the confirmed movement to authorized board
    participants.
13. Connected clients reconcile their board state.
14. The actor sees the confirmed task position.

**Alternative flows:**

-   If the save fails, the actor sees an error and the board returns to
    or reloads the last confirmed state.
-   If another user changed the task first, the server returns a
    conflict response and the client refreshes or reconciles.
-   If the destination column was deleted, the move is rejected and the
    latest board state is loaded.
-   If the actor loses permission, the action is denied.

**Postcondition:** The task has one persisted position and all
authorized connected users converge on that state.

## Flow 7 --- Collaborate Through Task Comments

**Actor:** Authorized project member

**Precondition:** The actor can view and comment on the task.

**Main flow:**

1.  Actor opens a task detail panel.
2.  Actor reads the task description and existing comments.
3.  Actor enters a comment.
4.  Actor submits the comment.
5.  System validates the comment and task access.
6.  System persists the comment with author and timestamp.
7.  System records a comment activity.
8.  System broadcasts the new comment to authorized users viewing the
    task or board.
9.  The comment appears in the discussion.
10. Relevant participants receive a notification if notification rules
    apply.

**Alternative flows:**

-   Empty comments are rejected.
-   A user without task access cannot read or comment.
-   A failed submission preserves the draft where practical.
-   Repeated submission must not create accidental duplicate comments.

**Postcondition:** The comment is persisted and visible to authorized
users.

## Flow 8 --- Real-Time Collaboration Between Two Users

**Actors:** Two or more authorized project members

**Precondition:** Users have access to the same project board.

**Main flow:**

1.  User A opens the project board.
2.  User B opens the same board in another browser session.
3.  Each user establishes an authenticated real-time connection.
4.  The server verifies each user's access before joining the board
    channel.
5.  User A creates, edits, or moves a task.
6.  The server validates and persists the change.
7.  The server records the relevant activity.
8.  The server broadcasts the confirmed event to authorized
    participants.
9.  User B receives the event.
10. User B's board updates without a manual refresh.
11. Both users continue working with the latest confirmed state.

**Alternative flows:**

-   A disconnected user is marked offline or temporarily unavailable
    according to the presence policy.
-   On reconnect, the client reloads or reconciles the board from
    persisted state.
-   A user removed from the project loses access to the board channel.
-   An unauthorized user cannot subscribe to a private board.
-   A duplicate or stale event is ignored or reconciled safely.

**Postcondition:** Authorized users see a consistent representation of
persisted board changes.

## Flow 9 --- View and Update Notifications

**Actor:** Authenticated user

**Precondition:** The user has access to the relevant notification
center.

**Main flow:**

1.  User opens the notification center.
2.  System retrieves notifications belonging to that user.
3.  User selects a notification.
4.  System checks that the user still has access to the linked resource.
5.  System opens the related task, project, or invitation.
6.  User marks the notification as read.
7.  The system persists the read state.

**Alternative flows:**

-   A notification referring to a resource the user can no longer access
    must not expose that resource.
-   An invalid or deleted resource produces a safe unavailable state.
-   A failed read-state update is communicated and can be retried.

**Postcondition:** The user has viewed the relevant notification and its
read state is updated.

## Flow 10 --- Remove a Member or Change a Role

**Actor:** Workspace Owner or Admin

**Precondition:** The actor has permission to manage the target member.

**Main flow:**

1.  Actor opens Workspace Settings.
2.  Actor selects Members.
3.  Actor selects a member.
4.  Actor chooses Change Role or Remove Member.
5.  System checks the actor's authority and applicable ownership rules.
6.  System requests confirmation for destructive or access-changing
    actions.
7.  System persists the role change or membership removal.
8.  System revokes affected access.
9.  The affected user's active sessions or live subscriptions are
    invalidated or re-authorized.
10. The system records an activity entry.
11. The member list is updated.

**Alternative flows:**

-   An actor cannot remove themselves if doing so would leave the
    workspace without an owner.
-   An admin cannot perform owner-only actions.
-   A user cannot elevate their own permissions.
-   A removed member cannot continue accessing data through an existing
    browser session or real-time connection.

**Postcondition:** Membership and permissions reflect the confirmed
change.

## Flow 11 --- Search, Filter, and Find Work

**Actor:** Authorized project member

**Precondition:** The actor can access the project board.

**Main flow:**

1.  Actor opens the board.
2.  Actor enters a search term or selects filters.
3.  System filters accessible tasks by title and supported fields.
4.  Actor may filter by status, priority, assignee, or due-date state.
5.  Actor selects a result.
6.  System opens the task detail view.
7.  Actor clears filters to return to the full board.

**Alternative flows:**

-   No matching tasks produces a useful empty state.
-   Invalid filter combinations are handled safely.
-   Search results must never include tasks from inaccessible projects.

**Postcondition:** The actor can locate relevant tasks without changing
their underlying data.

## Flow 12 --- View Project Progress and Activity

**Actor:** Project member or viewer

**Precondition:** The actor can access the project.

**Main flow:**

1.  Actor opens the project overview.
2.  System retrieves project details and permitted task summaries.
3.  System displays task totals by workflow status.
4.  System highlights overdue tasks and recently updated tasks.
5.  System displays recent activity.
6.  Actor selects a task or activity item to open its related resource.

**Alternative flows:**

-   Empty projects show zero-state information and a next action where
    appropriate.
-   Archived or deleted resources are handled with a safe unavailable
    state.
-   Counts and activity must be scoped to the actor's project access.

**Postcondition:** The actor can understand the current state of the
project.

------------------------------------------------------------------------

## 7. Business Rules

### 7.1 Workspace rules

-   Every workspace must have one owner.
-   A user can belong to multiple workspaces.
-   Workspace resources must be isolated from other workspaces.
-   A workspace must not be left without an owner.
-   Membership changes must take effect for future requests and active
    live connections.

### 7.2 Project rules

-   Every project belongs to one workspace.
-   **Every project must have at least one active Team.**
-   Project access must be explicitly established through the applicable
    membership and visibility rules.
-   A project cannot be moved across workspaces through an ordinary
    update.
-   Archived projects are read-only or otherwise restricted according to
    the archive policy.
-   Project deletion must not silently destroy unrelated workspace data.

### 7.3 Board rules

-   Every active project has one primary board in the MVP.
-   Every task belongs to one board column.
-   A column belongs to one board.
-   Column order must be stable and persisted.
-   A column with tasks cannot be deleted without a defined task
    disposition.

### 7.4 Task rules

-   Every task belongs to one project and one column within that
    project's board.
-   **Every task must belong to exactly one eligible Team in the project.**
-   Task title is required.
-   Task creator and creation time are system-managed.
-   An assignee, if present, must be eligible to participate in the project.
-   Task movement must preserve a valid column and position.
-   A task update must not silently overwrite a newer update.
-   Task deletion must be permission-checked and recorded according to
    the activity policy.

### 7.5 Team and subtask rules

- A team belongs to one workspace.
- A project may use only teams belonging to its workspace.
- **Every project must have at least one active Team; every task must belong to exactly one eligible Team.**
- Team membership does not automatically grant project access.
- A task's Team assignment is valid only when the team is active and associated with the task's project.
- An individual assignee must be an eligible member of the task's project and must satisfy the product's team assignment policy.
- A subtask belongs to the same project and board context as its parent and must have an eligible Team.
- The MVP supports one level of subtasks to keep progress and authorization rules predictable.
- Parent task and subtask records must be updated or deleted consistently.
- Team progress must use a documented counting rule and must avoid counting a parent and its child work as duplicate deliverables.
- Historical attribution must remain available when a team or member is archived or removed.

### 7.6 Comment rules

-   A comment belongs to one task.
-   A comment has one author.
-   Only users with access to the task can read its comments.
-   Editing and deletion follow the comment ownership and moderation
    policy.

### 7.7 Real-time rules

-   Only authorized users can join a board's live channel.
-   The server is authoritative for persisted state.
-   A success event is broadcast only after the corresponding mutation
    succeeds.
-   Reconnection must reconcile the client with current persisted data.
-   Events must be scoped to the resources and users authorized to
    receive them.

### 7.8 Notification rules

-   Notifications belong to individual recipients.
-   Notifications must not disclose inaccessible resource information.
-   Read state is specific to the recipient.
-   Duplicate event processing must not create repeated notifications.

------------------------------------------------------------------------

## 8. Data and State Requirements

### 8.1 Core business entities

-   User
-   Workspace
-   Workspace Membership
-   Invitation
-   Project
-   Project Membership
-   Team (Group)
-   Team Membership
-   Project-Team Association
-   Board
-   Board Column
-   Task
-   Comment
-   Label
-   Task-Label Association
-   Attachment Metadata
-   Notification
-   Activity Record

### 8.2 Important relationships

-   A user can belong to many workspaces.
-   A workspace can have many users through workspace memberships.
-   A workspace can contain many projects and teams.
-   A project can have many project members.
-   **A project must have at least one active Team.**
-   A team can be associated with one or more projects according to workspace rules.
-   A project has one primary board in the MVP.
-   A board has many ordered columns.
-   A column has many ordered tasks.
-   **Every task belongs to exactly one Team and one project/column.**
-   A task can have many comments and activity records.
-   A user can receive many notifications.
-   A task can have multiple labels.

### 8.3 Data integrity requirements

-   Required relationships must be enforced, including required Team on Project and Task.
-   Deleting or archiving a parent resource must follow an explicit lifecycle policy.
-   Cross-workspace relationships must be rejected.
-   Task ordering must remain valid after moves and deletions.
-   Timestamps must be consistently stored and displayed.
-   Important mutations must be atomic where partial completion would create inconsistent data.
-   Records used for authorization must be checked against the current persisted membership state.

------------------------------------------------------------------------

## 9. User Experience Requirements

### 9.1 General experience

-   The interface must be responsive across desktop, tablet, and mobile
    layouts.
-   Navigation and terminology must remain consistent.
-   Primary actions must be easy to find.
-   Destructive actions must require confirmation where appropriate.
-   Forms must show clear validation messages.
-   Long-running actions must show progress or loading feedback.
-   Errors must explain what happened and what the user can do next.
-   Empty states must explain why no content is shown and provide a
    relevant next action.

### 9.2 Kanban board experience

-   Columns must be visually distinct.
-   Tasks must show their title, priority, assignee, and due date when
    available.
-   Users must be able to open task details without losing their board
    context.
-   Drag-and-drop must provide clear drop indicators.
-   Board changes must not cause unnecessary full-page reloads.
-   Users must be able to identify when the board is reconnecting or
    synchronizing.
-   Essential actions must have accessible alternatives to pointer-only
    interactions.

### 9.3 Accessibility

-   Controls must have accessible names.
-   Interactive elements must be keyboard reachable.
-   Focus states must be visible.
-   Text and controls must have sufficient contrast.
-   Status must not be communicated by color alone.
-   Drag-and-drop actions must have an accessible alternative.
-   Form errors must be associated with their relevant fields.

------------------------------------------------------------------------

## 10. Non-Functional Requirements

### 10.1 Security

-   All protected operations must require authentication.
-   Authorization must be enforced for every resource access and
    mutation.
-   Sensitive session credentials must be handled securely.
-   Passwords must never be stored in plain text.
-   User input must be validated and safely handled.
-   Invitation tokens must be unpredictable, expiring, and single-use.
-   Private data must not leak through error messages, logs, search,
    notifications, or live events.
-   The system must apply reasonable request limits to sensitive
    operations.
-   Secrets and credentials must not be exposed in client-visible
    content.

### 10.2 Performance

-   Common screens should load promptly under the expected MVP workload.
-   Board retrieval should avoid unnecessary repeated requests.
-   Lists should support pagination or bounded result sizes where
    appropriate.
-   Filtering should avoid loading unrelated project data.
-   Database queries should use appropriate indexes.
-   Real-time events should contain only the data needed for clients to
    reconcile the affected view.

### 10.3 Reliability and consistency

-   Persisted data is the source of truth.
-   Failed mutations must not be represented as successful.
-   The application must handle temporary network disconnections.
-   Clients must be able to recover by reloading or reconciling
    persisted state.
-   Concurrent updates must have a defined conflict policy.
-   Critical multi-record operations must be atomic or recoverable.

### 10.4 Observability

-   Application errors should be logged with enough context to
    investigate.
-   Sensitive credentials and private content must not be logged.
-   Important failures should be distinguishable, including
    authorization failures, validation failures, and unexpected server
    errors.
-   The application should expose basic health information for
    operational checks.

### 10.5 Compatibility

-   Support current major desktop browsers.
-   Provide responsive layouts for common mobile and tablet sizes.
-   Handle refresh, direct navigation, and expired sessions
    consistently.

------------------------------------------------------------------------

## 11. Error, Empty, and Edge States

The product must explicitly handle the following situations:

  -----------------------------------------------------------------------
  Situation                           Expected behavior
  ----------------------------------- -----------------------------------
  No workspaces                       Show create or join workspace
                                      guidance

  No projects                         Show create-project action to
                                      authorized users

  Empty board                         Show an empty state and task
                                      creation action

  Empty column                        Show a clear drop target and
                                      add-task action

  No search results                   Show no-results message and
                                      clear-filter action

  Invalid form input                  Show field-level validation

  Unauthorized action                 Deny the action and show a safe
                                      message

  Resource not found                  Show a not-found state without
                                      leaking private data

  Invitation expired                  Explain that the invitation is no
                                      longer valid

  Invitation revoked                  Prevent acceptance and explain next
                                      steps

  Network unavailable                 Show connection status and retry
                                      guidance

  Real-time disconnected              Indicate disconnection and
                                      reconcile after reconnect

  Conflicting task update             Refresh or reconcile the latest
                                      task state

  Duplicate submission                Prevent or safely deduplicate the
                                      operation

  Deleted project or task             Show a safe unavailable state

  Removed workspace member            Revoke access, including live
                                      subscriptions
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 12. MVP Scope and Prioritization

### 12.1 P0 --- Must have

These are required for the core product to be considered functional:

-   Registration, sign-in, and sign-out.
-   Workspace creation.
-   Workspace membership and basic invitations.
-   Project creation and viewing.
-   Default Kanban board and columns.
-   Task creation, editing, deletion, and assignment.
-   Task movement and ordering.
-   Real-time board synchronization.
-   Basic role-based permissions.
-   Resource-level authorization.
-   Responsive core board experience.

### 12.2 P1 --- Should have if time permits

-   Task comments.
-   Activity history.
-   Notification center.
-   Project progress summary.
-   Task search and filters.
-   Member management refinements.
-   Improved reconnect and conflict feedback.
-   Basic automated tests for critical journeys.

### 12.3 P2 --- Future enhancements

-   Multiple boards per project.
-   Custom workflows and task statuses.
-   Subtasks and checklists.
-   File uploads.
-   User mentions.
-   Due-date reminders.
-   Advanced analytics.
-   Sprint planning.
-   Calendar and timeline views.
-   Recurring tasks.
-   Advanced search.
-   External integrations.
-   Fine-grained custom permissions.
-   Workspace-level audit exports.

### 12.4 Scope decision rule

If time is running short, protect the complete core journey:

**Sign in → Create workspace → Create project → Open board → Create task
→ Move task → See the update in another session.**

A complete and reliable journey is more valuable than many unfinished
modules.

------------------------------------------------------------------------

## 13. System Design and Architecture

This section defines the system's logical architecture and design constraints. It is intentionally technology-agnostic: it describes responsibilities, boundaries, data ownership, interactions, and quality attributes rather than prescribing a technology stack.

### 13.1 Architecture objectives

The architecture must:

- Keep workspace, project, team, board, task, and subtask responsibilities clearly separated.
- Enforce tenant and resource isolation consistently.
- Support real-time collaboration without making live connections the source of truth.
- Preserve data integrity during task moves, team assignments, and hierarchy changes.
- Allow modules to evolve independently while keeping the MVP operationally simple.
- Make authorization, validation, and business rules reusable across request types.
- Support future growth in users, workspaces, projects, teams, tasks, and concurrent board sessions.
- Make failures observable and recovery behavior explicit.

### 13.2 Recommended architectural style

Use a modular monolith with clearly defined domain modules and application boundaries for the MVP. A modular monolith keeps deployment and operations simple while preserving separation of concerns. It should not be implemented as one large collection of controllers with shared unrestricted data access.

Each module owns its business rules and exposes application-level operations to other modules. Cross-module changes must use explicit interfaces or application services rather than directly modifying another module's internal state.

Potential future extraction into separate services should be driven by real scaling, reliability, or organizational needs—not assumed as a requirement for the MVP.

### 13.3 Logical system context

```mermaid
flowchart TB
    U1[Workspace Owner / Admin]
    U2[Project Manager / Team Lead]
    U3[Member / Viewer]
    UI[Vynzo Web Application]
    API[Application Entry and Request Handling]
    RT[Real-Time Collaboration Gateway]
    CORE[Domain and Application Modules]
    DB[(Persistent Data Store)]
    CACHE[(Shared Ephemeral State)]
    JOBS[Background Work Processor]
    MSG[Email / Notification Delivery]

    U1 --> UI
    U2 --> UI
    U3 --> UI
    UI --> API
    UI <--> RT
    API --> CORE
    RT --> CORE
    CORE --> DB
    CORE --> CACHE
    CORE --> JOBS
    JOBS --> DB
    JOBS --> MSG
```

The browser communicates with the application through request/response operations and a separate real-time channel. Both channels must use the same identity, authorization, validation, and domain rules.

### 13.4 Layered architecture

```mermaid
flowchart TB
    subgraph Presentation[Presentation Layer]
        WEB[Web Screens and Components]
        CLIENT[Client State and Interaction]
    end

    subgraph Entry[Entry Layer]
        HTTP[Request Handlers]
        SOCKET[Real-Time Event Handlers]
    end

    subgraph Application[Application Layer]
        USE[Use Cases and Orchestration]
        AUTHZ[Authorization Policies]
        VALID[Input and State Validation]
    end

    subgraph Domain[Domain Layer]
        WORK[Workspace and Membership]
        TEAM[Team Management]
        PROJECT[Project Management]
        BOARD[Board and Workflow]
        TASK[Task and Subtask Management]
        COLLAB[Comments, Activity, Notifications]
    end

    subgraph Infrastructure[Infrastructure Layer]
        REPO[Persistence Adapters]
        LIVE[Live Event Delivery]
        QUEUE[Background Processing]
        OBS[Logging and Monitoring]
    end

    WEB --> CLIENT
    CLIENT --> HTTP
    CLIENT <--> SOCKET
    HTTP --> USE
    SOCKET --> USE
    USE --> AUTHZ
    USE --> VALID
    USE --> WORK
    USE --> GROUP
    USE --> PROJECT
    USE --> BOARD
    USE --> TASK
    USE --> COLLAB
    WORK --> REPO
    GROUP --> REPO
    PROJECT --> REPO
    BOARD --> REPO
    TASK --> REPO
    COLLAB --> REPO
    USE --> LIVE
    USE --> QUEUE
    USE --> OBS
```

### 13.5 Domain module responsibilities

| Module | Owns | Must not own |
|---|---|---|
| Identity and Accounts | User identity, account state, sessions | Workspace-specific permissions |
| Workspace | Workspace lifecycle, workspace membership, workspace roles | Task workflow rules |
| Teams | Team lifecycle, team membership, team lead | Project task persistence |
| Projects | Project lifecycle, project membership, project-team associations, initial team requirement | Board ordering implementation |
| Boards | Board lifecycle, columns, column ordering | Account identity |
| Tasks | Task lifecycle, assignment, status, ordering, parent/subtask relationships | Session management |
| Collaboration | Comments, activity records, notification intent | Independent authorization rules |
| Real-Time Delivery | Authorized channel membership and event delivery | Authoritative business state |
| Reporting | Read models and progress calculations | Direct mutation of task records |

### 13.6 Key domain boundaries and invariants

The following invariants must always hold:

1. A workspace is the top-level tenant boundary.
2. A project belongs to exactly one workspace.
3. A team belongs to exactly one workspace.
4. A project can be associated only with teams from its own workspace.
5. **Every project must have at least one active Team.**
6. Team membership does not itself grant project access.
7. A board belongs to one project.
8. A column belongs to one board.
9. A task belongs to one project, one valid board column, and one eligible Team.
10. A subtask belongs to the same project as its parent and must have an eligible Team.
11. A task's Team and individual assignee must be eligible for the project.
12. Every mutation must be authorized against current resource membership and role rules.
13. Real-time delivery must never broaden access beyond the persisted authorization model.

### 13.7 Core relationship model

```mermaid
erDiagram
    USER ||--o{ WORKSPACE_MEMBER : joins
    WORKSPACE ||--o{ WORKSPACE_MEMBER : has
    WORKSPACE ||--o{ TEAM : contains
    TEAM ||--o{ TEAM_MEMBER : has
    USER ||--o{ TEAM_MEMBER : joins
    WORKSPACE ||--o{ PROJECT : contains
    PROJECT ||--o{ PROJECT_MEMBER : has
    PROJECT ||--o{ PROJECT_TEAM : requires
    TEAM ||--o{ PROJECT_TEAM : participates
    PROJECT ||--|| BOARD : has
    BOARD ||--o{ BOARD_COLUMN : contains
    BOARD_COLUMN ||--o{ TASK : contains
    PROJECT ||--o{ TEAM : has_at_least_one
    TEAM ||--o{ TASK : owns
    USER ||--o{ TASK : assigned_to_optional
    TASK ||--o{ TASK : parent_of
    TASK ||--o{ COMMENT : has
    TASK ||--o{ ACTIVITY : records
    USER ||--o{ NOTIFICATION : receives
```

This is a conceptual relationship diagram. The final data model must also define unique constraints, deletion behavior, indexes, and lifecycle state.

### 13.8 Request and mutation flow

All mutations—whether initiated through a normal request or a real-time interaction—must follow a common sequence:

1. Identify the authenticated user.
2. Validate the request or event payload.
3. Load the minimum required resource context.
4. Verify workspace membership.
5. Verify project membership or visibility.
6. Verify the specific action permission.
7. Validate business invariants.
8. Execute the domain operation.
9. Persist all required changes atomically.
10. Record the activity and durable event intent.
11. Return the confirmed result.
12. Publish the event to authorized recipients.
13. Update dependent read models or notifications asynchronously where appropriate.

The real-time gateway must call the same application operations as the request handlers. It must not implement a weaker or separate set of business rules.

### 13.9 Team assignment and subtask transaction boundaries

A task create/update operation must validate, within one consistent operation:

- The task exists or is being created in a valid project/board/column.
- The project belongs to the requested workspace.
- **The Team is present, active, belongs to the same workspace, and is associated with the project.**
- The acting user can manage the task.
- Any individual assignee is eligible.

A subtask creation operation must validate:

- The parent task exists and is accessible.
- The parent belongs to the selected project and board.
- The actor can create subtasks.
- **The requested Team is eligible and associated with the project.**
- Any individual assignee is eligible.
- The hierarchy depth does not exceed the MVP limit.

The system must persist the task/subtask, required Team assignment, initial activity, and any durable event intent consistently. It must not leave a task/subtask without a valid Team or with an unrelated Team.

### 13.10 Data ownership and consistency

- Each domain module is responsible for its own writes and invariants.
- Cross-module reads should use explicit application queries or defined read models.
- Multi-entity changes must use a transaction or a documented recoverable workflow.
- The persistent data store is the source of truth for workspace, project, group, board, task, and subtask state.
- Cached data and live events are derived representations and must be rebuildable or reconcilable.
- Deletion should be deliberate. Prefer archive or soft-delete behavior for business records where history and auditability matter.
- Referential integrity must prevent cross-workspace and cross-project relationships.
- Progress summaries must be derived from a documented counting policy.

### 13.11 Real-time architecture

```mermaid
sequenceDiagram
    participant A as User A Client
    participant G as Real-Time Gateway
    participant S as Application Services
    participant D as Persistent Store
    participant E as Event Delivery
    participant B as User B Client

    A->>G: Submit task move
    G->>S: Authenticated move command
    S->>S: Validate identity, access, rules, version
    S->>D: Persist task move and activity
    D-->>S: Commit confirmed
    S->>E: Publish confirmed event
    E-->>G: Authorized board event
    G-->>A: Confirmed update
    G-->>B: Confirmed update
    B->>B: Reconcile board state
```

Real-time requirements:

- Channel membership must be authorized on connection and revalidated when access changes.
- Channels should be scoped to a workspace, project, or board as appropriate; broad global channels must not carry private project data.
- Clients send commands; the server emits confirmed events.
- A client must not broadcast a successful domain event directly to other clients.
- Events should include an event identifier, event type, resource identifier, actor identifier where appropriate, resource version, and event time.
- Events should carry minimal data. Clients may fetch the canonical resource when an event is incomplete or stale.
- Reconnection must trigger state reconciliation.
- Duplicate delivery must be safe.
- Removed users must be removed from affected live channels or denied on subsequent event delivery.

### 13.12 Concurrency and conflict handling

The system must explicitly handle simultaneous edits and task movement.

- Tasks should carry a monotonically increasing version or equivalent concurrency token.
- A mutation should include the version the client last observed.
- The server should reject or reconcile stale writes rather than silently overwrite newer changes.
- Task movement and ordering changes must be committed atomically.
- The client should show a conflict message or refresh the affected board state when the submitted version is stale.
- The MVP does not require automatic merging of arbitrary concurrent text edits.
- Repeated commands should be safely deduplicated where duplicate submission could create duplicate records.

### 13.13 Event delivery and background processing

Important domain changes may trigger secondary work such as notifications, invitation delivery, and activity distribution.

- Primary business mutations must not depend on a notification provider being available.
- The system should record durable event intent alongside the business transaction.
- A background processor may deliver notifications and other secondary effects.
- Failed delivery should be retried according to a bounded retry policy.
- Processing must be idempotent so retries do not create duplicate notifications.
- Failed jobs must be observable and recoverable.
- The system must distinguish a committed business action from a delayed secondary notification.

### 13.14 Authorization architecture

Authorization must be centralized and reusable.

Every protected operation should evaluate:

- Who is making the request?
- Which workspace owns the resource?
- Is the user an active workspace member?
- Does the user have access to the project?
- Is the group associated with that project?
- Is the requested action allowed for the user's role?
- Is the resource still active and accessible?

Authorization must be enforced for normal requests, real-time commands, file or attachment access, notifications, search results, activity feeds, and background actions that act on behalf of a user.

### 13.15 Scalability strategy

The MVP should be designed for growth without introducing unnecessary distributed complexity.

**Initial scale strategy**
- Keep domain modules within one deployable application.
- Keep persistent business state centralized and consistent.
- Bound list and activity queries.
- Index common workspace, project, board, task, group, and assignee lookups.
- Avoid loading all workspace tasks for a single board view.
- Use pagination for activity and notification histories.
- Keep real-time payloads small.
- Separate slow secondary work from interactive user requests.

**Growth strategy**
- Introduce dedicated read models for high-volume dashboards and group progress.
- Scale stateless application instances horizontally when demand requires it.
- Use shared presence and channel coordination when multiple real-time instances are deployed.
- Partition or archive high-volume activity data if operational evidence justifies it.
- Extract a domain into a separate service only when independent scaling, reliability, or ownership benefits outweigh distributed-system costs.

### 13.16 Reliability, security, and observability

**Reliability**
- Define timeouts and safe retry behavior for external operations.
- Make mutations idempotent where duplicate submission is possible.
- Reconcile client state after reconnect.
- Preserve committed business data if secondary delivery fails.

**Security**
- Enforce tenant isolation on every data access path.
- Validate all user-controlled identifiers against the authenticated user's permissions.
- Protect invitation acceptance and account recovery flows.
- Avoid exposing private data in logs, errors, event payloads, and notification previews.
- Apply rate limits to sensitive and abuse-prone operations.
- Record security-relevant membership and permission changes.

**Observability**
- Use structured logs with request or correlation identifiers.
- Record failures by operation and domain area.
- Monitor real-time connection and event-delivery failures.
- Monitor background processing failures and retry exhaustion.
- Track request latency and slow data access.
- Provide health checks for critical application dependencies.

### 13.17 Architecture decision records

The following decisions should be documented as the product evolves:

| Decision | MVP direction | Reason |
|---|---|---|
| Application shape | Modular monolith | Keeps delivery simple while preserving domain boundaries |
| Source of truth | Persistent business records | Avoids treating client or live state as authoritative |
| Authorization | Centralized resource-level policy | Reduces inconsistent access checks |
| Task conflicts | Version-based conflict detection | Prevents silent lost updates |
| Real-time updates | Persist first, publish confirmed events | Avoids broadcasting uncommitted state |
| Team assignment | Required Team owner plus optional individual assignee | Supports team accountability and personal responsibility |
| Subtask depth | One level in MVP | Keeps progress, permissions, and hierarchy manageable |
| Progress calculation | Defined leaf-work-item counting | Prevents parent/subtask double counting |
| Secondary effects | Durable event intent and retryable processing | Keeps core actions independent of delivery failures |

---

## 14. Two-Day Delivery Plan

This schedule is a time-boxed implementation target, not a guarantee
that every P1 item will be completed.

### Day 1 --- Core domain and collaboration

**Outcome:** Users can authenticate, create a workspace and project,
manage board tasks, and persist task changes.

1.  Establish project structure and shared application conventions.
2.  Define the core entities and relationships.
3.  Implement registration, sign-in, and session handling.
4.  Implement workspace creation and membership.
5.  Implement project creation and access rules.
6.  Initialize the board and default columns.
7.  Implement task creation, editing, deletion, and assignment.
8.  Implement task movement and ordering.
9.  Implement authenticated real-time board connections.
10. Broadcast confirmed task and board changes to authorized
    participants.

**Day 1 exit criteria:**

-   A user can sign in.
-   A user can create a workspace and project.
-   The project board loads with default columns.
-   Tasks can be created and moved.
-   Task state persists after refresh.
-   Two authorized sessions can receive a confirmed task update.

### Day 2 --- User experience, permissions, and quality

**Outcome:** The core experience is usable, permission-aware, tested,
and demonstrable.

1.  Build the responsive application shell and navigation.
2.  Build workspace and project views.
3.  Build the Kanban board and task detail experience.
4.  Implement drag-and-drop and failure recovery.
5.  Complete workspace and project role checks.
6.  Add comments if the core journey is stable.
7.  Add basic activity history and notifications if time permits.
8.  Test multi-user collaboration.
9.  Test unauthorized access and membership revocation.
10. Test reconnect, stale updates, and duplicate submissions.
11. Fix critical defects.
12. Prepare the deployment and product documentation.

**Day 2 exit criteria:**

-   The core journey works from start to finish.
-   The board is usable on supported screen sizes.
-   Role restrictions are enforced on protected operations.
-   Real-time updates work across two browser sessions.
-   Failed or conflicting updates are handled safely.
-   No known critical defect blocks the demonstration.

------------------------------------------------------------------------

## 15. Acceptance Test Scenarios

The following scenarios should be used as the MVP's minimum test
checklist.

### Authentication and onboarding

-   [ ] A new user can register.
-   [ ] An existing user can sign in.
-   [ ] Invalid credentials are rejected.
-   [ ] A signed-out user cannot access private pages.
-   [ ] A user can create a workspace.
-   [ ] The workspace creator becomes the owner.

### Workspace and project access

-   [ ] An owner can invite a member.
-   [ ] A valid invitation can be accepted.
-   [ ] An expired invitation is rejected.
-   [ ] A removed member loses access.
-   [ ] An authorized user can create a project.
-   [ ] An unauthorized user cannot open a private project.

### Board and task operations

-   [ ] A new project receives its default board columns.
-   [ ] An authorized user can create a task.
-   [ ] An authorized user can edit a task.
-   [ ] An authorized user can assign a task to an eligible member.
-   [ ] An authorized user can move a task to another column.
-   [ ] An authorized user can reorder tasks.
-   [ ] Task order persists after refresh.
-   [ ] A viewer cannot modify tasks.

### Real-time collaboration

-   [ ] Two authorized sessions can open the same board.
-   [ ] A task created in one session appears in the other.
-   [ ] A task moved in one session updates the other.
-   [ ] A task update is not broadcast when persistence fails.
-   [ ] A disconnected session can reconnect and reconcile state.
-   [ ] An unauthorized user cannot join a private board channel.
-   [ ] A removed member cannot continue receiving private board events.

### Comments, activity, and notifications

-   [ ] An authorized user can comment on a task.
-   [ ] A new comment appears for other authorized users.
-   [ ] Important task changes create activity records.
-   [ ] Relevant events create notifications for intended recipients.
-   [ ] A user cannot access a notification's linked resource after
    losing permission.

### General quality

-   [ ] Empty states are understandable.
-   [ ] Validation errors are clear.
-   [ ] Loading and failure states are handled.
-   [ ] The core experience works on desktop and mobile layouts.
-   [ ] No critical browser-console or server errors occur during the
    main journey.

------------------------------------------------------------------------

## 16. Risks and Mitigations

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  Scope exceeds two days  Incomplete product      Protect the P0
                                                  end-to-end journey

  Real-time state becomes Users see different     Persist first,
  inconsistent            board states            broadcast confirmed
                                                  changes, reconcile on
                                                  reconnect

  Concurrent task         Lost or overwritten     Version checks and
  movement                changes                 explicit conflict
                                                  handling

  Permission gaps         Private data exposure   Centralized server-side
                                                  authorization and
                                                  negative tests

  Drag-and-drop           Delays core delivery    Keep ordering rules
  complexity                                      simple and test
                                                  keyboard alternatives

  Invitation edge cases   Unauthorized membership Expiring, single-use
                                                  tokens and identity
                                                  validation

  Excessive UI complexity Slow delivery           Prioritize board, task
                                                  detail, and essential
                                                  navigation

  Unreliable              Missed or duplicate     Separate notification
  notifications           alerts                  processing from primary
                                                  task mutations

  Insufficient testing    Critical demo failures  Test the main journey
                                                  continuously, not only
                                                  at the end
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 17. Release and Completion Definition

The MVP is ready for demonstration when all of the following are true:

1.  A user can register or sign in.
2.  The user can create a workspace.
3.  The user can invite another person or otherwise establish a second
    authorized member.
4.  An authorized user can create a project.
5.  The project opens with a functioning Kanban board.
6.  Members can create, edit, assign, and move tasks.
7.  Task changes persist correctly.
8.  Two authorized sessions synchronize board changes.
9.  Workspace and project access restrictions are enforced.
10. Unauthorized access attempts are rejected.
11. The main experience has loading, empty, success, and error states.
12. The application can be demonstrated using realistic sample data.
13. Setup and usage instructions are documented.

### Required handoff documentation

-   Product overview and supported capabilities.
-   User roles and permission rules.
-   Main user journeys.
-   Business rules and edge cases.
-   Application setup instructions.
-   Sample account or demonstration setup instructions, without
    committing real credentials.
-   Known limitations and deferred features.
-   Basic test scenarios.

------------------------------------------------------------------------

## 18. Future Product Roadmap

### Release 1 --- Core collaborative workspace

-   Workspace and project management.
-   Kanban task management.
-   Real-time collaboration.
-   Basic roles and permissions.
-   Comments and activity.

### Release 2 --- Team productivity

-   Subtasks and checklists.
-   Mentions and richer notifications.
-   File attachments.
-   Due-date reminders.
-   Calendar view.
-   Advanced filters and saved views.

### Release 3 --- Project planning

-   Sprint planning.
-   Backlog management.
-   Timeline and Gantt views.
-   Workload and capacity planning.
-   Milestones and dependencies.
-   Advanced project reporting.

### Release 4 --- Extensibility

-   Custom workflows.
-   Configurable permissions.
-   External integrations.
-   Import and export.
-   Public API and webhooks.
-   Workspace-level audit and governance.

------------------------------------------------------------------------

## 19. Final Product Definition

Vynzo is a collaborative project-management application built around
workspaces, projects, Kanban boards, and tasks. Its defining capability
is that authorized team members can work on the same board and see
confirmed changes in near real time.

The MVP must prioritize a reliable end-to-end workflow over feature
breadth:

**Register → Create Workspace → Invite Member → Create Project → Open
Board → Create Task → Assign Task → Move Task → Collaborate in Real Time
→ Track Progress.**

Every feature must support this journey, respect the user's permissions,
preserve data integrity, and provide clear feedback when an action
succeeds, fails, or conflicts with another user's change.

**MVP completion standard:** A small team can use Vynzo to manage a
real project together, with consistent task state and secure access,
without relying on manual page refreshes to see one another's work.
