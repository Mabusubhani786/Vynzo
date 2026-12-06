import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createRouter, RouterProvider } from "@tanstack/react-router"
import { routeTree } from "./routeTree.gen"
import { NotificationToasts } from "@/components/notification-toasts"
import { ThemeProvider } from "@/components/theme-provider.tsx"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthProvider } from "@/lib/auth.tsx"
import { WorkspaceProvider } from "@/features/workspace/context.tsx"

import "./index.css"

const router = createRouter({
  routeTree,
  scrollRestoration: true,
  scrollToTopSelectors: ["#main-content"],
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <TooltipProvider>
        <AuthProvider>
          <WorkspaceProvider>
            <RouterProvider router={router} />
          </WorkspaceProvider>
        </AuthProvider>
        <NotificationToasts />
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>
)
