import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { PageSearch } from "@/components/page-search";
import { useState } from "react";
import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useMatch,
  useMatchRoute,
  useNavigate,
  useParams,
  useRouterState,
} from "@tanstack/react-router";
import { Bell, ChevronDown, LogOut, SquareKanban } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormCombobox } from "@/components/form-combobox";
import { Separator } from "@/components/ui/separator";
import { isAuthenticated } from "@/lib/auth.ts";
import { useAuth } from "@/lib/auth.tsx";
import {
  menuLinkOptions,
  menuLinks,
  roleMenu,
  type MenuLink,
} from "@/config/menu.ts";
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
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
    if (!isAuthenticated())
      throw redirect({ to: "/sign-in", search: { returnTo: location.href } });
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <SidebarProvider
      style={{ "--sidebar-width": "14rem" } as React.CSSProperties}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <AppSidebar />
      <SidebarInset className="vynzo-app-shell h-dvh min-h-0 min-w-0 overflow-hidden bg-background">
        <LayoutHeader />
        <div
          id="main-content"
          className="vynzo-content-scroll min-h-0 min-w-0 flex-1 overflow-y-auto"
          tabIndex={-1}
        >
          <div className="vynzo-app-content">
            <Outlet />
          </div>
        </div>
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
  const [accountOpen, setAccountOpen] = useState(false);
  const accountLinks = menuLinks(storeMember?.role_code, "account");
  const workspaceLinks = workspace ? menuLinks(role, "workspace") : [];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="vynzo-shell-header justify-center border-sidebar-border px-3 py-0">
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <Link
              to="/home"
              aria-label="Vynzo home"
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-2 text-sidebar-foreground group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Avatar size="sm">
                <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                  <SquareKanban className="size-4" aria-hidden="true" />
                </AvatarFallback>
              </Avatar>
              <span className="text-lg font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
                Vynzo
              </span>
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="py-2">
        <SidebarLinks label="Navigation" links={accountLinks} />
        {workspace ? (
          <SidebarLinks
            label={workspace.name}
            links={workspaceLinks}
            workspaceId={workspace.workspace_id}
          />
        ) : null}
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
            <Popover open={accountOpen} onOpenChange={setAccountOpen}>
              <PopoverTrigger
                aria-label="Account menu"
                render={
                  <button
                    type="button"
                    className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-sidebar-foreground transition-colors group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 hover:bg-sidebar-accent"
                  />
                }
              >
                <Avatar size="sm">
                  <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">
                    {(storeMember?.name ?? "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {state === "expanded" && (
                  <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                    <span className="truncate font-semibold">
                      {storeMember?.name ?? "Member"}
                    </span>
                    <span className="truncate text-xs text-sidebar-foreground/75">
                      {storeMember?.email ?? "Not signed in"}
                    </span>
                  </div>
                )}
                {state === "expanded" && (
                  <ChevronDown
                    className="ml-auto size-4 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </PopoverTrigger>
              <PopoverContent
                side="right"
                align="start"
                sideOffset={8}
                className="p-2"
              >
                <Card size="sm" className="gap-2">
                  <CardHeader>
                    <CardTitle>Account</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Item size="sm" className="flex-nowrap px-0">
                      <ItemMedia>
                        <Avatar size="sm">
                          <AvatarFallback>
                            {(storeMember?.name ?? "U").charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </ItemMedia>
                      <ItemContent className="min-w-0">
                        <ItemTitle className="max-w-full">
                          <span className="truncate">
                            {storeMember?.name ?? "Member"}
                          </span>
                        </ItemTitle>
                        <ItemDescription className="truncate">
                          {storeMember?.email}
                        </ItemDescription>
                      </ItemContent>
                    </Item>
                    {storeMember && (
                      <Badge variant="secondary" className="mt-2">
                        {workspace && role
                          ? roleMenu(role).role
                          : storeMember.role_name}
                      </Badge>
                    )}
                  </CardContent>
                </Card>
                <div className="flex flex-col gap-1">
                  <Separator />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    nativeButton={false}
                    render={<Link to="/settings" onClick={() => setAccountOpen(false)} />}
                  >
                    Settings
                  </Button>
                  <Separator />
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={signingOut}
                    aria-busy={signingOut}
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
                      <Spinner data-icon="inline-start" aria-hidden="true" />
                    ) : (
                      <LogOut data-icon="inline-start" aria-hidden="true" />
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

function SidebarLinks({
  label,
  links,
  workspaceId,
}: {
  label: string;
  links: MenuLink[];
  workspaceId?: string;
}) {
  const matchRoute = useMatchRoute();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <nav aria-label={workspaceId ? "Workspace sections" : "Account navigation"}>
      <SidebarGroup className="px-3">
        <SidebarGroupLabel className="block truncate" title={label}>
          {label}
        </SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {links.map(({ id, title, icon: Icon, to, exact }) => {
              const destination = menuLinkOptions(to, workspaceId);
              if (!destination) return null;
              return (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton
                    render={
                      <Link
                        {...destination}
                        activeOptions={{ exact }}
                        onClick={() => {
                          if (isMobile) setOpenMobile(false);
                        }}
                      />
                    }
                    tooltip={title}
                    className="pointer-coarse:min-h-11 data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground"
                    isActive={Boolean(
                      matchRoute({ ...destination, fuzzy: !exact })
                    )}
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
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const { title } = getPageMeta(pathname);
  const projectName = useMatch({
    from: "/__mainLayout/workspaces/$workspaceId/projects/$projectId",
    shouldThrow: false,
  })?.loaderData?.project.name;
  const { workspace } = useWorkspaceMenu();
  const workspaceId = useParams({
    strict: false,
    select: (params) => params.workspaceId,
  });
  const { workspaces, select } = useWorkspaces();
  const navigate = useNavigate();
  const dashboard = pathname === "/home" || pathname === "/";
  return (
    <header className="vynzo-shell-header vynzo-content-header flex flex-wrap items-center gap-x-2 gap-y-1 border-border bg-card py-2 md:flex-nowrap">
      <SidebarTrigger className="pointer-coarse:size-11" />
      <div className="min-w-0 flex-1">
        <Breadcrumb>
          <BreadcrumbList className="flex-nowrap">
            {workspace && (
              <>
                <BreadcrumbItem className="hidden sm:inline-flex">
                  <BreadcrumbLink render={<Link to="/workspaces" />}>
                    Workspaces
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:flex" />
              </>
            )}
            {workspace && title !== "Workspace" && (
              <>
                <BreadcrumbItem className="hidden min-w-0 sm:inline-flex">
                  <BreadcrumbLink
                    className="max-w-40 truncate"
                    render={
                      <Link
                        to="/workspaces/$workspaceId"
                        params={{ workspaceId: workspace.workspace_id }}
                      />
                    }
                  >
                    {workspace.name}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:flex" />
              </>
            )}
            {workspace && title === "Project details" && (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink
                    render={
                      <Link
                        to="/workspaces/$workspaceId/projects"
                        params={{ workspaceId: workspace.workspace_id }}
                      />
                    }
                  >
                    Projects
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            )}
            {!workspace && !dashboard && (
              <>
                <BreadcrumbItem className="hidden sm:inline-flex">
                  <BreadcrumbLink render={<Link to="/home" />}>
                    Home
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:flex" />
              </>
            )}
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">
                {dashboard
                  ? "Dashboard"
                  : title === "Workspace"
                    ? (workspace?.name ?? title)
                    : (projectName ?? title)}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      {workspaces.length > 1 && (
        <FormCombobox
          aria-label="Switch workspace"
          className="order-last w-full pointer-coarse:min-h-11 sm:order-none sm:w-auto sm:max-w-48"
          value={workspaceId ?? ""}
          onValueChange={(nextValue) => {
            const id = nextValue;
            if (id) {
              select(id);
              void navigate({
                to: "/workspaces/$workspaceId",
                params: { workspaceId: id },
              });
            }
          }}
          options={[
            { value: "", label: "Switch workspace", disabled: true },
            ...workspaces.map((workspace) => ({
              value: workspace.workspace_id,
              label: workspace.name,
            })),
          ]}
        />
      )}
      <PageSearch />
      <Link
        to="/notifications"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "pointer-coarse:size-11"
        )}
        aria-label="Notifications"
      >
        <Bell aria-hidden="true" />
      </Link>
      <ThemeToggle className="pointer-coarse:size-11" />
    </header>
  );
}
