# Product Requirements Document (PRD)

## Workspace, Project, Team & Task Management System

  Document field   Value
  ---------------- ------------------------------------------------------------
  Document type    Product Requirements Document
  Version          1.0
  Status           Draft -- requirements consolidated
  Prepared on      26 November 2026
  Product          Workspace, Project, Team & Task Management System
  Source           Handwritten requirements and subsequent user confirmations

------------------------------------------------------------------------

## Document Control

### Purpose

This document defines the confirmed product requirements and end-to-end
workflows for a multi-workspace application that organizes work through
Workspaces, Projects, Teams and Tasks. It covers user onboarding,
membership, role assignments, access boundaries and task assignment.

### Status and interpretation

-   **Confirmed** means explicitly stated or confirmed by the product
    requester.
-   **Proposed from workflow** means a reasonable workflow
    interpretation that still requires validation.
-   **TBD** means the requirement has not yet been specified and must
    not be treated as an agreed product rule.

This PRD consolidates the supplied requirements. It does not assume
unconfirmed features such as task statuses, comments, attachments,
notifications beyond invitation email, time tracking, reporting, billing
or integrations.

## 1. Executive Summary

The product is a hierarchical workspace and work-management application.
An Owner creates Workspaces and assigns an Admin to each Workspace.
Users may belong to multiple Workspaces, and the same user may be an
Admin in multiple Workspaces.

Within a Workspace, authorized users create Projects. Project membership
is restricted to members of the parent Workspace. Within a Project,
authorized users create Teams. Team membership is restricted to members
of the parent Project. Tasks are created within Teams by Project
Managers or Team Leads, and each Task has exactly one assigned member
who must belong to the relevant Team.

The application also supports invitation-based onboarding, email
verification, user registration, profile completion and login.

## 2. Product Goals

1.  Organize work through a clear Workspace → Project → Team → Task
    hierarchy.
2.  Support multiple Workspaces per user.
3.  Support separate Admin assignments for each Workspace, including the
    same Admin across multiple Workspaces.
4.  Enforce membership inheritance rules when adding users to Projects
    and Teams.
5.  Provide role- and membership-based access.
6.  Support invitation-based user onboarding.
7.  Ensure Tasks are created only by authorized roles and assigned to
    one eligible Team member.

## 3. Scope

### 3.1 In Scope

-   Owner registration and authentication.
-   Workspace creation.
-   Workspace Admin assignment.
-   Multiple Workspace membership for a user.
-   Workspace member management and invitations.
-   Project creation within a Workspace.
-   Project member management, limited to Workspace members.
-   Team creation within a Project.
-   Team member management, limited to Project members.
-   Task creation within a Team by Project Managers and Team Leads.
-   Assignment of exactly one Team member to each Task.
-   Invitation acceptance, email verification, registration and profile
    completion.
-   Role and membership-based access enforcement.

### 3.2 Out of Scope / Not Yet Specified

The following are not confirmed requirements and are excluded from the
committed scope until clarified:

-   Task status lifecycle, priorities, due dates and progress tracking.
-   Multiple assignees, watchers or task followers.
-   Task comments, attachments and activity history.
-   Notifications other than invitation emails.
-   Dashboards, analytics and reports beyond basic navigation.
-   Time tracking, timesheets and workload management.
-   Billing, subscriptions and payment processing.
-   External integrations and automation.
-   Detailed UI design, visual system and technology stack.

## 4. Users, Roles and Responsibilities

The roles identified are Owner, Admin, Project Manager, Team Lead and
Employee.

  -----------------------------------------------------------------------
  Role                    Intended scope          Confirmed / stated
                                                  responsibilities
  ----------------------- ----------------------- -----------------------
  Owner                   Application / Workspace Creates Workspaces and
                          ownership               assigns Admin access
                                                  for each Workspace.

  Admin                   Workspace               Manages Workspace users
                                                  and invitations.

  Project Manager         Project                 Identified as a role;
                                                  confirmed as permitted
                                                  to create Tasks.
                                                  Detailed project
                                                  permissions are TBD.

  Team Lead               Team                    Identified as a role;
                                                  confirmed as permitted
                                                  to create Tasks.
                                                  Detailed team
                                                  permissions are TBD.

  Employee                Assigned memberships    Uses the application
                                                  and accesses areas
                                                  permitted by their
                                                  memberships and
                                                  permissions. Detailed
                                                  permissions are TBD.
  -----------------------------------------------------------------------

### 4.1 Role Assignment Rules

-   A user may hold different roles in different Workspaces or
    organizational scopes; the exact role-combination rules are TBD.
-   The same user may be Admin in multiple Workspaces.
-   Each Workspace must have its own Admin assignment.
-   Whether a Workspace can have more than one Admin at the same time is
    TBD.
-   Project Manager and Team Lead are the only roles confirmed as able
    to create Tasks.
-   The exact process for assigning Project Manager and Team Lead roles
    is TBD.

## 5. Core Information Architecture

``` text
Application
├── Authentication and Onboarding
│   ├── Owner Registration
│   ├── Invitation Acceptance
│   ├── Email Verification
│   ├── User Registration
│   ├── Profile Completion
│   └── Login
├── Workspace Management
│   ├── Workspace Creation
│   ├── Workspace Details
│   ├── Admin Assignment
│   ├── Workspace Members
│   └── Projects
├── Project Management
│   ├── Project Creation
│   ├── Project Details
│   ├── Project Members
│   └── Teams
├── Team Management
│   ├── Team Creation
│   ├── Team Details
│   ├── Team Members
│   └── Tasks
├── Task Management
│   ├── Task Creation
│   ├── Task Details
│   └── Single-member Assignment
└── Role and Access Management
    ├── Owner
    ├── Admin
    ├── Project Manager
    ├── Team Lead
    └── Employee
```

## 6. Functional Requirements

### FR-01: Owner Registration and Login

**Description:** The Owner must be able to register and access the
application.

**Requirements** - The application must provide an Owner registration
flow. - The Owner must verify their email address. - The Owner must be
able to complete profile information. - The Owner must be able to log in
after completing the required registration steps. - After login, the
Owner must be able to access Workspace management.

**Acceptance criteria** - A registered and verified Owner can log in. -
An unverified account cannot proceed as an activated account, subject to
the final authentication policy. - The Owner can reach the Workspace
creation function after successful login.

### FR-02: Workspace Creation

**Actor:** Owner

**Description:** The Owner creates and manages Workspaces.

**Requirements** - The Owner must be able to create a Workspace. - A
Workspace must be stored as an independent organizational unit. - The
application must associate Projects with their parent Workspace. - The
Owner must be able to view Workspaces they own or are authorized to
manage.

**Acceptance criteria** - A successfully created Workspace is visible to
its Owner. - A Project cannot be created without a parent Workspace. -
Each Workspace has an Admin assignment.

### FR-03: Workspace Admin Assignment

**Actor:** Owner

**Description:** The Owner assigns a user as Admin for a Workspace.

**Requirements** - The Owner must be able to select an existing user or
create a user for Admin access. - The Owner must be able to assign Admin
access to a specific Workspace. - The same user may be assigned as Admin
in multiple Workspaces. - Admin authority must be scoped to the
Workspace or Workspaces to which the user is assigned. - Each Workspace
must maintain its own Admin assignment.

**Acceptance criteria** - The same user can be assigned Admin in
Workspace A and Workspace B. - Admin access in Workspace A does not
automatically grant Admin access in Workspace B. - The system records
which user is Admin for each Workspace.

**TBD:** Whether each Workspace has exactly one active Admin or may have
multiple Admins.

### FR-04: Workspace Membership

**Actor:** Admin

**Description:** Admin manages membership of the Workspace.

**Requirements** - Admin must be able to view Workspace members. - Admin
must be able to invite users by email. - The system must generate an
invitation link and send it to the invited user's email address. - A
user may belong to multiple Workspaces. - A user must have a separate
membership relationship with each Workspace they join.

**Acceptance criteria** - A user can be a member of more than one
Workspace. - Membership in one Workspace does not automatically create
membership in another. - The system can identify a user's membership in
each Workspace independently.

### FR-05: Project Creation

**Actor:** Authorized user; exact authorization to be finalized.

**Description:** Projects are created inside Workspaces.

**Requirements** - An authorized user must be able to create a Project
within a selected Workspace. - Each Project must reference one parent
Workspace. - Project details must be captured and saved. - A Project
must be accessible according to its membership and permission rules.

**Acceptance criteria** - Every Project is associated with a
Workspace. - A Project cannot exist without a parent Workspace.

**TBD:** Whether Admins, Project Managers, or both may create Projects.

### FR-06: Project Membership

**Actor:** Authorized user; exact authorization to be finalized.

**Description:** Users are added to Projects from the parent Workspace's
member list.

**Requirements** - The application must display eligible Workspace
members when adding Project members. - Only members of the parent
Workspace may be added to its Project. - Project membership must be
stored separately from Workspace membership. - The application must
support assigning an appropriate Project role or access level; the
detailed role model is TBD.

**Acceptance criteria** - A Workspace member can be added to a Project
in that Workspace. - A user who is not a member of the parent Workspace
cannot be added directly to the Project. - The system validates
eligibility on the backend as well as in the UI.

### FR-07: Team Creation

**Actor:** Authorized user; exact authorization to be finalized.

**Description:** Teams are created inside Projects.

**Requirements** - An authorized user must be able to create a Team
within a selected Project. - Each Team must reference one parent
Project. - A Team must belong to the Project selected during creation.

**Acceptance criteria** - Every Team is associated with a Project. - A
Team cannot exist without a parent Project.

**TBD:** Whether Project Managers, Team Leads, Admins or a combination
of roles may create Teams.

### FR-08: Team Membership

**Actor:** Authorized user; exact authorization to be finalized.

**Description:** Users are added to Teams from the parent Project's
member list.

**Requirements** - The application must display eligible Project members
when adding Team members. - Only members of the parent Project may be
added to its Team. - Team membership must be stored separately from
Project membership. - The application must support assigning an
appropriate Team role or access level; detailed rules are TBD.

**Acceptance criteria** - A Project member can be added to a Team in
that Project. - A user who is not a member of the parent Project cannot
be added directly to the Team. - The system validates eligibility on the
backend as well as in the UI.

### FR-09: Task Creation

**Actors:** Project Manager and Team Lead.

**Description:** Tasks are created within Teams.

**Requirements** - Only a Project Manager or Team Lead may create a
Task. - A Task must be created in the context of a Team. - The Task must
be associated with its parent Team and, through that Team, its parent
Project and Workspace. - The creator must provide the Task details
supported by the product's Task form. The exact required fields are TBD.

**Acceptance criteria** - A Project Manager can create a Task in an
eligible Team. - A Team Lead can create a Task in an eligible Team. - An
Employee cannot create a Task unless separately granted an authorized
role. - A Task cannot be created without a parent Team.

### FR-10: Task Assignment

**Actor:** Project Manager or Team Lead during Task creation; later
reassignment permissions are TBD.

**Description:** Each Task is assigned to exactly one Team member.

**Requirements** - The Task must have one assigned member. - The
assigned user must be a member of the Task's parent Team. - The system
must reject assignment to a user who is not a member of that Team. - The
system must not support multiple assignees for one Task under the
confirmed rules.

**Acceptance criteria** - A Task can be saved with one eligible Team
member as assignee. - A Task cannot be assigned to two or more
members. - A non-Team member cannot be assigned to the Task.

### FR-11: Invitation and User Onboarding

**Actors:** Admin and invited user.

**Description:** Invited users complete onboarding before accessing the
application.

**Requirements** - Admin can initiate an invitation for a user. - The
system generates an invitation link. - The system sends the invitation
by email. - The invited user can open the invitation link. - The user
verifies their email address. - The user completes registration and
profile details. - After successful onboarding, the user can log in. -
Existing users must be able to accept additional invitations without
creating duplicate accounts.

**Acceptance criteria** - A new user can complete onboarding from a
valid invitation. - An existing user can join another Workspace or
eligible lower-level entity using the same account. - The system
associates the accepted invitation with the intended Workspace, Project
or Team context.

**TBD:** Invitation expiry, revocation, resend, duplicate invitation
handling and whether email verification can be reused across
invitations.

### FR-12: Authentication and Authorized Navigation

**Description:** Users see and access only the application areas
permitted by their memberships and roles.

**Requirements** - After login, the system must identify the user's
Workspace memberships. - The system must display Workspaces available to
the user. - Within a Workspace, the system must limit Projects to those
the user is authorized to access. - Within a Project, the system must
limit Teams to those the user is authorized to access. - Task access
must follow the applicable membership and permission rules. - Backend
APIs must enforce access checks; hiding UI elements alone is
insufficient.

**Acceptance criteria** - A user cannot access a Workspace merely
because they belong to a different Workspace. - A Project member must
also be a member of the parent Workspace. - A Team member must also be a
member of the parent Project. - Task assignment is restricted to members
of the parent Team.

## 7. End-to-End User Journeys

### Journey A: Create Workspace and Assign Admin

1.  Owner registers and verifies email.
2.  Owner logs in.
3.  Owner creates a Workspace.
4.  Owner selects or creates a user.
5.  Owner assigns the user as Admin for that Workspace.
6.  System saves the Workspace and Admin relationship.
7.  Owner can repeat the process for additional Workspaces.
8.  The same user may be assigned as Admin in multiple Workspaces.

### Journey B: Invite a User to a Workspace

1.  Admin logs in and selects a Workspace they administer.
2.  Admin opens Workspace Members.
3.  Admin enters the invitee's email address.
4.  System generates and sends the invitation link.
5.  Invitee opens the link.
6.  New invitee registers, verifies email and completes their profile.
7.  Existing invitee authenticates with their existing account.
8.  System creates the membership for the intended Workspace.
9.  User can access the Workspace according to assigned permissions.

### Journey C: Create a Project and Add Members

1.  Authorized user opens a Workspace.
2.  User creates a Project.
3.  System associates the Project with that Workspace.
4.  User opens Project Members.
5.  System lists members of the parent Workspace.
6.  User selects eligible members and assigns Project access.
7.  System saves Project membership.

### Journey D: Create a Team and Add Members

1.  Authorized user opens a Project.
2.  User creates a Team.
3.  System associates the Team with that Project.
4.  User opens Team Members.
5.  System lists members of the parent Project.
6.  User selects eligible members and assigns Team access.
7.  System saves Team membership.

### Journey E: Create and Assign a Task

1.  Project Manager or Team Lead opens an eligible Team.
2.  User selects Create Task.
3.  User enters Task details.
4.  System displays eligible members of the selected Team.
5.  Creator selects exactly one member.
6.  System validates the creator's permission and the assignee's Team
    membership.
7.  System saves the Task with one assignee.
8.  The assigned member can access the Task according to permissions.

## 8. Business Rules

  -----------------------------------------------------------------------
  ID                                  Rule
  ----------------------------------- -----------------------------------
  BR-01                               A Workspace must have its own Admin
                                      assignment.

  BR-02                               The same user may be Admin in
                                      multiple Workspaces.

  BR-03                               A user may belong to multiple
                                      Workspaces.

  BR-04                               Each Workspace membership is
                                      maintained independently.

  BR-05                               A Project belongs to one Workspace.

  BR-06                               Only members of the parent
                                      Workspace can be added to its
                                      Projects.

  BR-07                               A Team belongs to one Project.

  BR-08                               Only members of the parent Project
                                      can be added to its Teams.

  BR-09                               A Task belongs to one Team.

  BR-10                               Only Project Managers and Team
                                      Leads can create Tasks.

  BR-11                               Each Task has exactly one assigned
                                      member.

  BR-12                               The assigned member must belong to
                                      the Task's parent Team.

  BR-13                               Invitation-based onboarding
                                      includes email verification and
                                      profile completion.

  BR-14                               Existing users can accept
                                      additional invitations using their
                                      existing account.

  BR-15                               Access must be enforced by the
                                      backend according to membership and
                                      role permissions.
  -----------------------------------------------------------------------

## 9. Data Model -- Conceptual

The following is a logical model, not a finalized database schema.

``` text
User
 ├── WorkspaceMembership
 │    ├── Workspace
 │    └── WorkspaceRole / Admin Assignment
 │
 ├── ProjectMembership
 │    ├── Project
 │    └── ProjectRole
 │
 └── TeamMembership
      ├── Team
      └── TeamRole

Workspace
 └── Projects
      └── Teams
           └── Tasks
                └── One Assigned User
```

### 9.1 Main Entities

  -----------------------------------------------------------------------
  Entity                  Purpose                 Key relationship
  ----------------------- ----------------------- -----------------------
  User                    Stores application user Can have multiple
                          identity and profile    memberships

  Workspace               Top-level               Has an Admin assignment
                          organizational unit     and contains Projects

  WorkspaceMembership     Associates a User with  Supports multiple
                          a Workspace             Workspaces per User

  Project                 Work unit inside a      Belongs to one
                          Workspace               Workspace

  ProjectMembership       Associates a User with  User must be a member
                          a Project               of the parent Workspace

  Team                    Team inside a Project   Belongs to one Project

  TeamMembership          Associates a User with  User must be a member
                          a Team                  of the parent Project

  Task                    Work item inside a Team Belongs to one Team and
                                                  has one assignee

  Invitation              Supports                References its intended
                          invitation-based        invitation context
                          onboarding              
  -----------------------------------------------------------------------

### 9.2 Relationship Cardinality

-   User ↔ Workspace: many-to-many through WorkspaceMembership.
-   Workspace → Project: one-to-many.
-   User ↔ Project: many-to-many through ProjectMembership.
-   Project → Team: one-to-many.
-   User ↔ Team: many-to-many through TeamMembership.
-   Team → Task: one-to-many.
-   Task → Assigned User: exactly one assignee under the confirmed rule.

## 10. Access Control Matrix

The matrix below separates confirmed permissions from permissions still
requiring a decision.

  -------------------------------------------------------------------------
  Capability   Owner       Admin        Project     Team Lead   Employee
                                        Manager                 
  ------------ ----------- ------------ ----------- ----------- -----------
  Create       Confirmed   TBD          TBD         TBD         TBD
  Workspace                                                     

  Assign       Confirmed   No confirmed TBD         TBD         TBD
  Workspace                permission                           
  Admin                                                         

  Manage       TBD         Confirmed    TBD         TBD         TBD
  Workspace                                                     
  members                                                       

  Create       TBD         TBD          TBD         TBD         TBD
  Project                                                       

  Manage       TBD         TBD          TBD         TBD         TBD
  Project                                                       
  members                                                       

  Create Team  TBD         TBD          TBD         TBD         TBD

  Manage Team  TBD         TBD          TBD         TBD         TBD
  members                                                       

  Create Task  Not         Not          Confirmed   Confirmed   Not
               confirmed   confirmed                            permitted
                                                                by
                                                                confirmed
                                                                role rule

  Assign one   TBD         TBD          Confirmed   Confirmed   TBD
  Task member                           in creation in creation 
                                        flow        flow        
  -------------------------------------------------------------------------

**Note:** "TBD" means the permission was not explicitly established. It
must be resolved before implementing the final authorization matrix.

## 11. Validation and Error Handling Requirements

  -----------------------------------------------------------------------
  Scenario                            Expected result
  ----------------------------------- -----------------------------------
  Assign the same user as Admin in    Allow
  multiple Workspaces                 

  Add a user to multiple Workspaces   Allow

  Add a non-Workspace member to a     Reject
  Project                             

  Add a non-Project member to a Team  Reject

  Employee attempts to create a Task  Reject

  Project Manager creates a Task      Allow, subject to access to the
                                      Team

  Team Lead creates a Task            Allow, subject to access to the
                                      Team

  Assign a non-Team member to a Task  Reject

  Assign multiple users to one Task   Reject

  Create a Project without a          Reject
  Workspace                           

  Create a Team without a Project     Reject

  Create a Task without a Team        Reject

  Access a Workspace without          Reject
  membership or an authorized         
  ownership relationship              
  -----------------------------------------------------------------------

The backend must validate these conditions for every relevant create,
update and assignment operation.

## 12. Non-Functional Requirements

The following are baseline requirements proposed for implementation and
require product/engineering confirmation:

-   **Security:** Enforce authentication and authorization on backend
    operations.
-   **Tenant isolation:** Prevent users from accessing data belonging to
    Workspaces for which they have no authorization.
-   **Data integrity:** Enforce valid parent-child relationships between
    Workspace, Project, Team and Task.
-   **Identity consistency:** Use one user identity across multiple
    Workspace memberships.
-   **Auditability:** Consider recording who created and changed
    memberships, role assignments and Tasks. Detailed audit requirements
    are TBD.
-   **Reliability:** Avoid creating duplicate membership or invitation
    records during repeated requests.
-   **Usability:** Provide clear validation feedback when a user is
    ineligible for a Project, Team or Task assignment.

No numerical performance, availability, retention or recovery targets
have been supplied.

## 13. Acceptance Criteria -- E2E

The initial release can be considered functionally aligned with this PRD
when the following scenarios pass:

1.  Owner can register, verify email and log in.
2.  Owner can create multiple Workspaces.
3.  Owner can assign an Admin to each Workspace.
4.  The same user can be Admin in more than one Workspace.
5.  A user can join multiple Workspaces using one account.
6.  Admin can invite users to a Workspace.
7.  Invited users can complete email verification and profile
    registration.
8.  An authorized user can create a Project within a Workspace.
9.  Only parent Workspace members can join that Project.
10. An authorized user can create a Team within a Project.
11. Only parent Project members can join that Team.
12. Project Manager can create a Task in an eligible Team.
13. Team Lead can create a Task in an eligible Team.
14. Each Task has exactly one assignee.
15. The assignee must be a member of the Task's parent Team.
16. Unauthorized operations are rejected by backend authorization
    checks.

## 14. Open Questions and Decisions Required

**Current release decision, December 5, 2026.** Signup grants immediate access. The email verification clauses in criteria 1 and 7 are outside this release. Invitees use link acceptance and account activation or sign-in. The shipped role and membership rules govern this release wherever the PRDs differ. Criterion 11 follows the workspace-level team roster and separate private project access checks. Criterion 14 requires an accountable team and permits an unassigned individual. Criterion 15 applies when an individual is assigned. See the [approved role and invitation rules](../docs/SECURITY_PERMISSIONS.md#current-workspace-and-project-rules) for OQ-01–OQ-10.

These questions are retained for traceability. The current release uses the linked dispositions.

  -----------------------------------------------------------------------
  ID                      Open question           Why it matters
  ----------------------- ----------------------- -----------------------
  OQ-01                   Can a Workspace have    Determines Admin
                          multiple Admins         assignment cardinality.
                          simultaneously, or      
                          exactly one?            

  OQ-02                   Can Project Managers    Defines Project Manager
                          create or manage Teams? permissions.

  OQ-03                   Can Team Leads invite   Defines Team membership
                          Project members into    administration.
                          their Teams?            

  OQ-04                   What happens to Project Defines cascading
                          and Team memberships    membership and access
                          when a user is removed  behavior.
                          from a Workspace?       

  OQ-05                   What happens to Team    Defines membership
                          memberships when a user consistency.
                          is removed from a       
                          Project?                

  OQ-06                   Can Admins create       Defines Admin scope.
                          Projects and Teams, or  
                          only manage Workspace   
                          members?                

  OQ-07                   Can a Task assignee be  Defines reassignment
                          changed after creation, permissions.
                          and who can change it?  

  OQ-08                   What are invitation     Defines invitation
                          expiry, cancellation    lifecycle.
                          and resend rules?       

  OQ-09                   What fields are         Defines forms and
                          mandatory for           validation.
                          Workspace, Project,     
                          Team and Task creation? 

  OQ-10                   Can a user hold         Defines
                          multiple roles within   role-combination rules.
                          the same Workspace or   
                          Project?                
  -----------------------------------------------------------------------

## 15. Release Scope Summary

### Included in the defined scope

-   Owner account and Workspace creation.
-   Per-Workspace Admin assignment.
-   Multiple Workspace memberships per user.
-   Workspace member invitations.
-   Project and Project membership management.
-   Team and Team membership management.
-   Task creation by Project Managers and Team Leads.
-   Single-member Task assignment.
-   Invitation-based registration and email verification.
-   Membership and role-based authorization.

### Pending before implementation sign-off

-   Final permission matrix for all roles.
-   Admin cardinality per Workspace.
-   Project and Team creation permissions.
-   Membership removal and cascading behavior.
-   Task reassignment rules.
-   Invitation lifecycle and required form fields.

------------------------------------------------------------------------

## Appendix A -- Mermaid E2E Flow

``` mermaid
flowchart TD
    A[Owner Registration] --> B[Email Verification]
    B --> C[Owner Login]
    C --> D[Create Workspace]
    D --> E[Assign Workspace Admin]
    E --> F[Workspace Created]
    F --> G[Admin Invites Workspace Members]
    G --> H[Invitation Acceptance]
    H --> I[Registration and Profile Completion]
    I --> J[Workspace Membership]
    J --> K[Create Project]
    K --> L[Select Workspace Members]
    L --> M[Project Membership]
    M --> N[Create Team]
    N --> O[Select Project Members]
    O --> P[Team Membership]
    P --> Q{Authorized Creator?}
    Q -->|Project Manager or Team Lead| R[Create Task]
    Q -->|Other role| X[Reject Task Creation]
    R --> S[Select One Team Member]
    S --> T{Assignee belongs to Team?}
    T -->|Yes| U[Save Task]
    T -->|No| V[Reject Assignment]
    U --> W[Task Assigned]
```

## Appendix B -- Terminology

  -----------------------------------------------------------------------
  Term                                Definition
  ----------------------------------- -----------------------------------
  Owner                               User responsible for creating
                                      Workspaces and assigning Workspace
                                      Admins.

  Workspace                           Top-level organizational unit.

  Admin                               User assigned to administer a
                                      particular Workspace.

  Workspace Member                    User associated with a Workspace
                                      through membership.

  Project                             Work unit created inside a
                                      Workspace.

  Project Manager                     Project-level role authorized to
                                      create Tasks.

  Team                                Group created inside a Project.

  Team Lead                           Team-level role authorized to
                                      create Tasks.

  Employee                            User who accesses permitted
                                      application resources.

  Task                                Work item created inside a Team and
                                      assigned to exactly one Team
                                      member.

  Invitation                          Email-based mechanism to invite a
                                      user into an application context.
  -----------------------------------------------------------------------
