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
import { Bell, Loader2, LogOut, SquareKanban } from "lucide-react";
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
                    {(storeMember?.name ?? "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                {state === "expanded" && (
                  <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                    <span className="truncate font-semibold">{storeMember?.name ?? "Member"}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {storeMember?.email ?? "Not signed in"}
                    </span>
                  </div>
                )}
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
