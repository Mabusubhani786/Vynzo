import { Outlet, createRootRoute } from "@tanstack/react-router"
import { bootstrapAuth } from "@/lib/auth.ts"

export const Route = createRootRoute({
  beforeLoad: async () => {
    await bootstrapAuth()
  },
  component: RootComponent,
})

function RootComponent() {
  return <Outlet />
}
