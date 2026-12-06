import { PageSearch } from "@/components/page-search";
import { Link, Outlet, createRootRoute } from "@tanstack/react-router"
import { bootstrapAuth } from "@/lib/auth.ts"
import { useAppStore } from "@/store/app-store.ts"

export const Route = createRootRoute({
  beforeLoad: async () => {
    await bootstrapAuth()
    useAppStore.getState().hydrate()
  },
  component: RootComponent,
  notFoundComponent: () => (
    <main className="mx-auto grid max-w-lg gap-3 px-4 py-12">
      <h1 className="text-2xl font-semibold">Page unavailable</h1>
      <p className="text-muted-foreground">This page may have moved, or you may no longer have access.</p>
      <PageSearch />
      <Link to="/" className="w-fit text-primary underline underline-offset-4">Return to Vynzo</Link>
    </main>
  ),
})

function RootComponent() {
  return <Outlet />
}
