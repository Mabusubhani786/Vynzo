export interface PageMeta {
  title: string;
  tagline: string;
}

const PAGES: Record<string, PageMeta> = {
  "/": { title: "Home", tagline: "Your teams, projects and work at a glance." },
  "/home": { title: "Home", tagline: "Your teams, projects and work at a glance." },
  "/about": { title: "About Vynzo", tagline: "A calm workspace for small teams to plan and track work." },
  "/settings": { title: "Setting", tagline: "Your account and appearance preferences." },
  "/notifications": { title: "Notifications", tagline: "Updates about work you can access." },
  "/access-denied": { title: "Access denied", tagline: "You don’t have access to this page or it doesn’t exist." },
  "/onboarding": { title: "Workspace onboarding", tagline: "Get your workspace up and running." },
  "/workspaces": { title: "Workspaces", tagline: "Create a workspace, then invite the people who work in it." },
  "/workspaces/$workspaceId": { title: "Workspace", tagline: "Workspace overview." },
  "/workspaces/$workspaceId/members": { title: "Member", tagline: "Invite people and assign their role." },
  "/workspaces/$workspaceId/projects": { title: "Project", tagline: "Every project starts with a team and a board." },
  "/workspaces/$workspaceId/teams": { title: "Teams", tagline: "Manage the teams in this workspace." },
  "/workspaces/$workspaceId/projects/$projectId": { title: "Project details", tagline: "Project information." },
  "/workspaces/$workspaceId/settings": { title: "Workspace settings", tagline: "Workspace details and status." },
  "/invitations/$token": { title: "Workspace invitation", tagline: "Review and accept your invitation." },
  "/sign-in": { title: "Sign in", tagline: "Welcome back." },
  "/sign-up": { title: "Signup", tagline: "Create your Vynzo account." },
  "/validate": { title: "Validate", tagline: "Enter the 6-digit code sent to your email." },
};

const FALLBACK: PageMeta = {
  title: "Vynzo",
  tagline: "Plan, assign, and track work together.",
};

export const getPageMeta = (pathname: string): PageMeta => {
  const current = pathname.split("/").filter(Boolean);
  for (const [pattern, meta] of Object.entries(PAGES)) {
    const parts = pattern.split("/").filter(Boolean);
    if (parts.length !== current.length) continue;
    if (parts.every((part, index) => part.startsWith("$") || part === current[index])) {
      return meta;
    }
  }
  return FALLBACK;
};
