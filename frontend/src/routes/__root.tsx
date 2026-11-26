import { Outlet, createRootRoute } from "@tanstack/react-router"
import { bootstrapAuth } from "@/lib/auth.ts"
import { useAppStore } from "@/store/app-store.ts"

export const Route = createRootRoute({
  beforeLoad: async () => {
    await bootstrapAuth()
    useAppStore.getState().hydrate()
  },
  component: RootComponent,
})

function RootComponent() {
  return <Outlet />
}
