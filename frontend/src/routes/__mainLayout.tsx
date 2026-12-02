import { useState } from "react";
import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import { Bell, ChevronRight, House, icons, Loader2, LogOut, SquareKanban } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { isAuthenticated } from "@/lib/auth.ts";
import { useAuth } from "@/lib/auth.tsx";
import { menuItems } from "@/config/menu";
import { useAppStore } from "@/store/app-store.ts";
import { useWorkspaces } from "@/features/workspace/context";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { getPageMeta } from "@/config/page-meta.ts";

/** Matches a menu path to the URL, treating `$param` segments as wildcards and parents as prefixes. */
const isMenuActive = (target: string | undefined, pathname: string): boolean => {
  if (!target) return false;
  const targetParts = target.split("/").filter(Boolean);
  const currentParts = pathname.split("/").filter(Boolean);
  if (targetParts.length > currentParts.length) return false;
  return targetParts.every(
    (part, index) => part.startsWith("$") || part === currentParts[index],
  );
};

export const Route = createFileRoute("/__mainLayout")({
  beforeLoad: ({ location }) => {
    if (!isAuthenticated()) throw redirect({ to: "/sign-in", search: { returnTo: location.href } });
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "13rem" } as React.CSSProperties}>
      <AppSidebar />
      <SidebarInset className="h-svh min-h-0 overflow-hidden">
        <LayoutHeader />
        <main className="m-2.5 min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-card p-2.5">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function AppSidebar() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { state } = useSidebar();
  const { logout } = useAuth();
  const storeUser = useAppStore((store) => store.user);
  const menus = useAppStore((store) => store.menus);
  const params = useParams({ strict: false }) as Record<string, string | undefined>;
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const navGroups = menus.map((group) => {
    const seen = new Set<string>();
    return {
      id: group.id,
      label: group.label ?? group.title,
      icon: group.icon ?? group.items[0]?.icon,
      to: group.to,
      rawTo: group.to ?? group.items[0]?.to,
      items: group.items.flatMap((item) => {
        const rawTo = item.to ?? group.to;
        if (!rawTo) return [];
        const to = rawTo
          .replace("$workspaceId", params.workspaceId ?? "")
          .replace("$projectId", params.projectId ?? "");
        if (!to || to.includes("$") || seen.has(to)) return [];
        seen.add(to);
        return [{ id: item.id, label: item.label ?? item.title, to, rawTo, icon: item.icon }];
      }),
    };
  });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <Link
              to="/home"
              aria-label="Vynzo home"
              className="flex h-9 items-center gap-2 rounded-lg p-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:p-0"
            >
              <Avatar size="sm">
                <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                  <SquareKanban className="size-4" aria-hidden="true" />
                </AvatarFallback>
              </Avatar>
              {state === "expanded" && (
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-semibold">Vynzo</span>
                  <span className="text-xs text-muted-foreground">Workspace</span>
                </div>
              )}
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarSeparator className="mx-0" />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupAction render={<Link to="/home" />} title="Home" aria-label="Home">
            <House aria-hidden="true" />
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link to="/home" />} tooltip="Home" isActive={pathname === "/home"}>
                  <House className="size-4" aria-hidden="true" />
                  <span>Home</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {navGroups.length > 0
                ? navGroups.map((group) => {
                    const single = group.items.length === 1 ? group.items[0] : undefined;
                    const label = single?.label ?? group.label;
                    const iconName = single?.icon ?? group.icon;
                    const Icon = iconName
                      ? (icons[iconName as keyof typeof icons] ?? SquareKanban)
                      : SquareKanban;
                    const rawTo = group.rawTo;
                    const resolvedTo = rawTo
                      ?.replace("$workspaceId", params.workspaceId ?? "")
                      .replace("$projectId", params.projectId ?? "");
                    const to = resolvedTo && !resolvedTo.includes("$") ? resolvedTo : undefined;

                    if (group.items.length <= 2) {
                      if (!to) return null;
                      return (
                        <SidebarMenuItem key={group.id}>
                          <SidebarMenuButton
                            render={<Link to={to} />}
                            tooltip={label}
                            isActive={isMenuActive(rawTo, pathname)}
                          >
                            <Icon className="size-4" aria-hidden="true" />
                            <span>{label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    }

                    const open = openGroups[group.id] !== false;
                    const toggle = () =>
                      setOpenGroups((current) => ({ ...current, [group.id]: !open }));
                    return (
                      <SidebarMenuItem key={group.id}>
                        <SidebarMenuButton
                          tooltip={group.label}
                          isActive={
                            isMenuActive(rawTo, pathname) ||
                            group.items.some((item) => isMenuActive(item.rawTo, pathname))
                          }
                          onClick={toggle}
                        >
                          <Icon className="size-4" aria-hidden="true" />
                          <span>{group.label}</span>
                        </SidebarMenuButton>
                        <SidebarMenuAction
                          aria-label={open ? `Collapse ${group.label}` : `Expand ${group.label}`}
                          aria-expanded={open}
                          onClick={toggle}
                        >
                          <ChevronRight
                            className={open ? "rotate-90 transition-transform" : "transition-transform"}
                            aria-hidden="true"
                          />
                        </SidebarMenuAction>
                        <SidebarMenuBadge className="right-7">{group.items.length}</SidebarMenuBadge>
                        {open && group.items.length > 0 && (
                          <SidebarMenuSub>
                            {group.items.map((item) => (
                              <SidebarMenuSubItem key={item.id}>
                                <SidebarMenuSubButton
                                  render={<Link to={item.to} />}
                                  isActive={isMenuActive(item.rawTo, pathname)}
                                >
                                  <span>{item.label}</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ))}
                          </SidebarMenuSub>
                        )}
                      </SidebarMenuItem>
                    );
                  })
                : menuItems.map((item) => (
                    <SidebarMenuItem key={item.to}>
                      <SidebarMenuButton
                        render={<Link to={item.to} />}
                        tooltip={item.title}
                        isActive={pathname === item.to}
                      >
                        <item.icon />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton render={<Link to="/settings" />} tooltip="Setting" isActive={pathname === "/settings"}>
                <SquareKanban className="size-4" aria-hidden="true" />
                <span>Setting</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <Popover>
              <PopoverTrigger
                openOnHover
                delay={200}
                closeDelay={200}
                nativeButton={false}
                render={
                  <div className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0" />
                }
              >
                <Avatar size="sm">
                  <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">
                    {(storeUser?.name ?? "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {state === "expanded" && (
                  <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                    <span className="truncate font-semibold">{storeUser?.name ?? "User"}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {storeUser?.email ?? "Not signed in"}
                    </span>
                  </div>
                )}
              </PopoverTrigger>
              <PopoverContent side="right" align="start" sideOffset={8} className="p-2">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 rounded-lg p-2">
                    <Avatar size="sm">
                      <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">
                        {(storeUser?.name ?? "U").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                      <span className="truncate font-semibold">{storeUser?.name ?? "User"}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {storeUser?.email ?? "Not signed in"}
                      </span>
                    </div>
                  </div>
                  <Separator />
                  <Button variant="ghost" size="sm" type="button" className="w-full justify-start">
                    Profile
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full justify-start" render={<Link to="/settings" />}>
                    Settings
                  </Button>
                  <Separator />
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={signingOut}
                    aria-label="Log out"
                    onClick={async () => {
                      setSigningOut(true);
                      try {
                        await logout();
                      } finally {
                        setSigningOut(false);
                        await navigate({ to: "/sign-in" });
                      }
                    }}
                    className="w-full justify-start"
                  >
                    {signingOut ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <LogOut aria-hidden="true" />
                    )}
                    Log out
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function LayoutHeader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { title, tagline } = getPageMeta(pathname);
  const workspaceId = useParams({ strict: false, select: (params) => params.workspaceId });
  const { workspaces, select } = useWorkspaces();
  const navigate = useNavigate();
  return (
    <header className="flex min-h-12 shrink-0 items-center gap-2 border-b border-border bg-background px-4 py-2">
      <h1 className="sr-only">{title}</h1>
      <SidebarTrigger />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to="/home" />}>Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <p className="truncate text-xs text-muted-foreground">{tagline}</p>
      </div>
      {workspaces.length > 1 && (
        <NativeSelect aria-label="Switch workspace" className="max-w-32 sm:max-w-48" value={workspaceId ?? ""} onChange={(event) => {
          const id = event.target.value;
          if (id) {
            select(id);
            void navigate({ to: "/workspaces/$workspaceId", params: { workspaceId: id } });
          }
        }}>
          <NativeSelectOption value="" disabled>Switch workspace</NativeSelectOption>
          {workspaces.map((workspace) => <NativeSelectOption key={workspace.workspace_id} value={workspace.workspace_id}>{workspace.name}</NativeSelectOption>)}
        </NativeSelect>
      )}
      <Link to="/notifications" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Notifications">
        <Bell aria-hidden="true" />
      </Link>
      <ThemeToggle />
    </header>
  );
}
