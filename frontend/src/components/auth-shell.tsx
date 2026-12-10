import { PageSearch } from "@/components/page-search";
import type { ReactNode } from "react";
import { SquareKanban } from "lucide-react";
import { cn } from "@/lib/utils";

export function AuthShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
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
