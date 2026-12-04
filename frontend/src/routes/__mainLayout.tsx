import { useState } from "react";
import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useMatchRoute,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import { Bell, ChevronDown, Loader2, LogOut, SquareKanban } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { isAuthenticated } from "@/lib/auth.ts";
import { useAuth } from "@/lib/auth.tsx";
import { menuLinkOptions, menuLinks, roleMenu, type MenuLink } from "@/config/menu.ts";
import { useWorkspaceMenu } from "@/features/workspace/use-workspace-menu.ts";
import { useAppStore } from "@/store/app-store.ts";
import { useWorkspaces } from "@/features/workspace/context";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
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
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/__mainLayout")({
  beforeLoad: ({ location }) => {
    if (!isAuthenticated()) throw redirect({ to: "/sign-in", search: { returnTo: location.href } });
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "14rem" } as React.CSSProperties}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3">Skip to content</a>
      <AppSidebar />
      <SidebarInset className="h-dvh min-h-0 min-w-0 overflow-hidden bg-background">
        <LayoutHeader />
        <main id="main-content" className="min-h-0 min-w-0 flex-1 overflow-y-auto" tabIndex={-1}>
          <div className="vynzo-app-content"><Outlet /></div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function AppSidebar() {
  const { state } = useSidebar();
  const { logout } = useAuth();
  const storeMember = useAppStore((store) => store.member);
  const { workspace, role } = useWorkspaceMenu();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const accountLinks = menuLinks(storeMember?.role_code, "account");
  const workspaceLinks = workspace ? menuLinks(role, "workspace") : [];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <Link
              to="/home"
              aria-label="Vynzo home"
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:p-0"
            >
              <Avatar size="sm">
                <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                  <SquareKanban className="size-4" aria-hidden="true" />
                </AvatarFallback>
              </Avatar>
              {state === "expanded" && (
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="text-lg font-semibold tracking-tight">Vynzo</span>
                </div>
              )}
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarSeparator className="mx-0" />
      <SidebarContent>
        <SidebarLinks label="Navigation" links={accountLinks} />
        {workspace ? (
          <SidebarLinks
            label={`Workspace · ${roleMenu(role).role}`}
            links={workspaceLinks}
            workspaceId={workspace.workspace_id}
          />
        ) : null}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <Popover>
              <PopoverTrigger
                aria-label="Account menu"
                render={
                  <button type="button" className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0" />
                }
              >
                <Avatar size="sm">
                  <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">
                    {(storeMember?.name ?? "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {state === "expanded" && (
                  <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                    <span className="truncate font-semibold">{storeMember?.name ?? "Member"}</span>
                    <span className="truncate text-xs text-sidebar-foreground/75">
                      {storeMember?.email ?? "Not signed in"}
                    </span>
                  </div>
                )}
                {state === "expanded" && <ChevronDown className="ml-auto size-4 shrink-0" aria-hidden="true" />}
              </PopoverTrigger>
              <PopoverContent side="right" align="start" sideOffset={8} className="p-2">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 rounded-lg p-2">
                    <Avatar size="sm">
                      <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">
                        {(storeMember?.name ?? "U").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                      <span className="truncate font-semibold">{storeMember?.name ?? "Member"}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {storeMember?.email ?? "Not signed in"}
                      </span>
                    </div>
                  </div>
                  <Separator />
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

function SidebarLinks({ label, links, workspaceId }: {
  label: string;
  links: MenuLink[];
  workspaceId?: string;
}) {
  const matchRoute = useMatchRoute();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <nav aria-label={workspaceId ? "Workspace sections" : "Account navigation"}>
      <SidebarGroup>
        <SidebarGroupLabel className="block truncate" title={label}>{label}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {links.map(({ id, title, icon: Icon, to, exact }) => {
              const destination = menuLinkOptions(to, workspaceId);
              if (!destination) return null;
              return (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    render={<Link {...destination}
                      activeOptions={{ exact }}
                      onClick={() => { if (isMobile) setOpenMobile(false); }}
                    />}
                    tooltip={title}
                    className="min-h-9"
                    isActive={Boolean(matchRoute({ ...destination, fuzzy: !exact }))}
                  >
                    <Icon aria-hidden="true" />
                    <span>{title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
}

function LayoutHeader() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { title, tagline } = getPageMeta(pathname);
  const workspaceId = useParams({ strict: false, select: (params) => params.workspaceId });
  const { workspaces, select } = useWorkspaces();
  const navigate = useNavigate();
  const dashboard = pathname === "/home" || pathname === "/";
  return (
    <header className="flex min-h-13 shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b border-border bg-card px-4 py-1.5 sm:px-6">
      <SidebarTrigger className="size-11 sm:size-8" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Breadcrumb>
          <BreadcrumbList className="flex-nowrap">
            {!dashboard && <>
              <BreadcrumbItem><BreadcrumbLink render={<Link to="/home" />}>Home</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
            </>}
            <BreadcrumbItem className="min-w-0"><BreadcrumbPage className="truncate">{dashboard ? "Dashboard" : title}</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {!dashboard && <p className="hidden truncate text-xs text-muted-foreground sm:block">{tagline}</p>}
      </div>
      {workspaces.length > 1 && (
        <NativeSelect aria-label="Switch workspace" className="order-last w-full [&_select]:h-11 sm:order-none sm:w-auto sm:max-w-48 sm:[&_select]:h-8" value={workspaceId ?? ""} onChange={(event) => {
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
      <Link to="/notifications" className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-11 sm:size-8")} aria-label="Notifications">
        <Bell aria-hidden="true" />
      </Link>
      <ThemeToggle className="size-11 sm:size-8" />
    </header>
  );
}
