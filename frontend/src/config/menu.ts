import { Bell, House, Info, LayoutDashboard, LayoutGrid, Settings, Settings2, SquareKanban, Users as Members, UsersRound as MembersRound } from "lucide-react"
import admin from "./menu-configs/admin.json"
import employee from "./menu-configs/employee.json"
import owner from "./menu-configs/owner.json"
import projectManager from "./menu-configs/project-manager.json"
import teamLead from "./menu-configs/team-lead.json"
import viewer from "./menu-configs/viewer.json"

const configs = {
  OWNER: owner,
  ADMIN: admin,
  PROJECT_MANAGER: projectManager,
  TEAM_LEAD: teamLead,
  EMPLOYEE: employee,
  MEMBER: employee,
  PROJECT_MEMBER: employee,
  VIEWER: viewer,
}

const icons = { Bell, House, Info, LayoutDashboard, LayoutGrid, Settings, Settings2, SquareKanban, Members, MembersRound }
const destinations = [
  "/home", "/workspaces", "/notifications", "/about", "/settings",
  "/workspaces/$workspaceId", "/workspaces/$workspaceId/projects",
  "/workspaces/$workspaceId/teams", "/workspaces/$workspaceId/members",
  "/workspaces/$workspaceId/settings",
] as const
type Destination = (typeof destinations)[number]

export const roleMenu = (roleCode: string | undefined) =>
  roleCode && Object.hasOwn(configs, roleCode) ? configs[roleCode as keyof typeof configs] : viewer

export function menuLinks(roleCode: string | undefined, group: "account" | "workspace") {
  const items = roleMenu(roleCode).menus.find((menu) => menu.id === group)?.items ?? []
  return items.flatMap((item) => {
    const to = destinations.find((destination) => destination === item.to)
    if (!to) return []
    return [{
      ...item,
      to,
      icon: icons[item.icon as keyof typeof icons] ?? SquareKanban,
      exact: to !== "/workspaces/$workspaceId/projects",
    }]
  })
}

export type MenuLink = ReturnType<typeof menuLinks>[number]

export function menuLinkOptions(to: Destination, workspaceId?: string) {
  if (to.includes("$workspaceId") && !workspaceId) return null
  return { to, params: workspaceId && to.includes("$workspaceId") ? { workspaceId } : {} }
}
