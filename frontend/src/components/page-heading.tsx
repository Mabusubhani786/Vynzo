import type { ReactNode } from "react";

export function PageHeading({ title, description, action, id }: {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
      <div className="min-w-0">
        <h1 id={id} className="vynzo-page-heading break-words">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {action}
    </header>
  );
}
