import { PageSearch } from "@/components/page-search";
import type { ReactNode } from "react";
import { CheckCircle2, Circle, Clock3, SquareKanban } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export function AuthShell({ children, wide, signIn }: { children: ReactNode; wide?: boolean; signIn?: boolean }) {
  const mark = <SquareKanban className="size-5" aria-hidden="true" />;

  if (signIn) {
    return (
      <main className="grid min-h-svh grid-rows-[auto_1fr] bg-card lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)] lg:grid-rows-1">
        <header className="flex min-w-0 flex-col bg-sidebar px-5 text-sidebar-foreground sm:px-8 xl:px-12">
          <div className="flex items-center justify-between gap-4 border-b border-sidebar-border py-4 lg:py-6">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                {mark}
              </span>
              <span className="text-xl font-semibold tracking-tight">Vynzo</span>
            </div>
            <PageSearch triggerClassName="border-sidebar-border bg-sidebar-accent text-sidebar-foreground sm:w-auto hover:bg-sidebar-accent/75 hover:text-sidebar-foreground focus-visible:border-sidebar-ring focus-visible:ring-sidebar-ring/50 dark:border-sidebar-border dark:bg-sidebar-accent dark:hover:bg-sidebar-accent/75" />
          </div>
          <div className="mx-auto hidden w-full max-w-lg flex-1 flex-col justify-center gap-8 py-10 lg:flex xl:gap-10">
            <p className="text-balance text-5xl leading-[1.04] font-semibold tracking-[-0.04em] xl:text-6xl">
              Plan, assign, and track work <span className="text-sidebar-primary">together.</span>
            </p>
            <SignInBoardPreview />
          </div>
        </header>
        <div className="flex min-w-0 justify-center px-5 pt-12 pb-8 sm:px-10 sm:pt-20 lg:items-center lg:py-12">
          <div className="w-full max-w-[26rem]">{children}</div>
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-svh grid-cols-1 grid-rows-[auto_1fr] bg-card lg:grid-cols-[minmax(18rem,2fr)_3fr] lg:grid-rows-1">
      <header className="flex flex-wrap items-center gap-3 bg-sidebar px-5 py-4 text-sidebar-foreground lg:min-h-svh lg:flex-col lg:flex-nowrap lg:items-start lg:justify-center lg:gap-6 lg:p-12 xl:p-20">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground lg:size-12">
          <SquareKanban className="size-5 lg:size-6" aria-hidden="true" />
        </span>
        <span className="text-xl font-semibold tracking-tight lg:text-4xl">Vynzo</span>
        <p className="hidden max-w-xs text-lg leading-relaxed lg:block">
          Plan, assign, and track work together.
        </p>
        <div className="ml-auto lg:ml-0"><PageSearch /></div>
      </header>
      <div className="flex min-w-0 items-center justify-center px-5 py-8 sm:p-10">
        <div className={cn("w-full max-w-sm", wide && "max-w-lg")}>{children}</div>
      </div>
    </main>
  );
}

function SignInBoardPreview() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-xl border border-sidebar-border bg-sidebar-accent/25">
      <div className="flex items-center gap-2 border-b border-sidebar-border px-4 py-3.5 text-sm font-semibold">
        <SquareKanban className="size-4 text-sidebar-primary" />
        Website launch
        <span className="ms-auto text-xs font-normal text-sidebar-foreground/65">Example board</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 p-3 [--preview-gap:--spacing(2.5)] xl:p-4">
        <div className="min-w-0">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium">
            <Circle className="size-3 shrink-0 text-sidebar-foreground/65" />
            To do
          </div>
          <Card size="sm" className="mt-15 bg-sidebar-accent/65 text-sidebar-foreground ring-sidebar-border">
            <CardContent className="wrap-anywhere">Check mobile layout</CardContent>
          </Card>
        </div>
        <div className="min-w-0">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium">
            <Clock3 className="size-3 shrink-0 text-sidebar-primary" />
            In progress
          </div>
          <Card size="sm" className="vynzo-sign-in-preview-card relative z-10 bg-sidebar-primary text-sidebar-primary-foreground ring-sidebar-primary">
            <CardContent className="wrap-anywhere font-semibold">Review copy</CardContent>
          </Card>
        </div>
        <div className="min-w-0">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium">
            <CheckCircle2 className="size-3 shrink-0 text-sidebar-foreground/65" />
            Done
          </div>
          <Card size="sm" className="bg-sidebar-accent/65 text-sidebar-foreground ring-sidebar-border">
            <CardContent className="wrap-anywhere">Confirm scope</CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
