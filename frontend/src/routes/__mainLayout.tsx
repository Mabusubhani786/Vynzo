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
import { Loader2, LogOut, SquareKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isAuthenticated } from "@/lib/auth.ts";
import { useAuth } from "@/lib/auth.tsx";
import { menuItems } from "@/config/menu";
import { useAppStore } from "@/store/app-store.ts";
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

const AUTH_PATHS = new Set(["/sign-in", "/sign-up", "/validate"]);

export const Route = createFileRoute("/__mainLayout")({
  beforeLoad: () => {
    if (!isAuthenticated()) throw redirect({ to: "/sign-in" });
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <SidebarProvider style={{ "--sidebar-width": "13rem" } as React.CSSProperties}>
      <AppSidebar />
      <SidebarInset>
        <LayoutHeader />
        <main className="vynzo-page">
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

  const seen = new Set<string>();
  const navItems = menus
    .flatMap((group) =>
      group.items.flatMap((item) => {
        if (item.kind !== "screen" || !item.to || AUTH_PATHS.has(item.to)) return [];
        const to = item.to
          .replace("$workspaceId", params.workspaceId ?? "")
          .replace("$projectId", params.projectId ?? "");
        if (!to || to.includes("$")) return [];
        return [{ id: item.id, title: item.title, to }];
      }),
    )
    .filter((item) => {
      if (seen.has(item.to)) return false;
      seen.add(item.to);
      return true;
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
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.length > 0
                ? navItems.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        render={<Link to={item.to} />}
                        tooltip={item.title}
                        isActive={pathname === item.to}
                      >
                        <SquareKanban className="size-4" aria-hidden="true" />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))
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
      </SidebarContent>
      <SidebarRail />
      <SidebarSeparator className="mx-0" />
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
                  <div className="vynzo-nav-link w-full cursor-pointer group-data-[collapsible=icon]:w-auto group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0" />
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
              <PopoverContent side="right" align="start" sideOffset={8} className="vynzo-panel p-2">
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
                  <div className="vynzo-divider" />
                  <button type="button" className="vynzo-nav-link">Profile</button>
                  <Link to="/settings" className="vynzo-nav-link">Settings</Link>
                  <div className="vynzo-divider" />
                  <Button
                    type="button"
                    variant="ghost"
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
                    className="vynzo-btn vynzo-btn-danger w-full justify-start"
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
    </Sidebar>
  );
}

function LayoutHeader() {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background px-4">
      <SidebarTrigger />
      <div className="flex-1" />
      <ThemeToggle />
    </header>
  );
}
