import type { ReactNode } from "react";

export function PageHeading({
  title,
  description,
  action,
  id,
  visuallyHidden = false,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  id?: string;
  visuallyHidden?: boolean;
}) {
  if (visuallyHidden)
    return (
      <h1 id={id} className="sr-only">
        {title}
      </h1>
    );

  return (
    <header className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 flex-1 basis-52 flex-col gap-2">
        <h1 id={id} className="vynzo-page-heading wrap-anywhere">
          {title}
        </h1>
        {description && (
          <p className="max-w-prose text-sm wrap-anywhere text-muted-foreground sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action}
    </header>
  );
}
