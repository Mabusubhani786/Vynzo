import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { RotateCcw, RefreshCw } from "lucide-react";
import { RecordSearch } from "@/components/record-search";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Spinner } from "@/components/ui/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type SearchProps = Pick<
  ComponentProps<typeof RecordSearch>,
  "label" | "placeholder" | "value" | "onChange" | "maxLength"
>;

export function PageToolbar({
  title,
  id,
  search,
  action,
  onRefresh,
  reset,
}: {
  title?: string;
  id?: string;
  search?: SearchProps;
  action?: ReactNode;
  onRefresh?: () => Promise<unknown>;
  reset?: { label: string; disabled: boolean; onClick: () => void };
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);

  async function refresh() {
    setRefreshing(true);
    setRefreshError(false);
    try {
      await (onRefresh ? onRefresh() : router.invalidate({ sync: true }));
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {title && (
        <h1 id={id} className="sr-only">
          {title}
        </h1>
      )}
      <div
        role="group"
        aria-label={title ? title + " controls" : "Page controls"}
        className="flex min-w-0 items-center gap-1 sm:gap-2"
      >
        {search && (
          <RecordSearch
            {...search}
            showClear={false}
            inputRef={input}
            className="max-w-sm flex-1"
          />
        )}
        <ButtonGroup aria-label="Search controls">
          {(search || reset) && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={reset?.label ?? "Clear search"}
                    disabled={reset?.disabled ?? !search?.value}
                    onClick={() => {
                      if (reset) reset.onClick();
                      else search?.onChange("");
                      input.current?.focus();
                    }}
                  />
                }
              >
                <RotateCcw aria-hidden="true" />
              </TooltipTrigger>
              <TooltipContent>{reset?.label ?? "Clear search"}</TooltipContent>
            </Tooltip>
          )}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Refresh"
                  disabled={refreshing}
                  aria-busy={refreshing}
                  onClick={() => void refresh()}
                />
              }
            >
              {refreshing ? (
                <Spinner aria-hidden="true" />
              ) : (
                <RefreshCw aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>Refresh</TooltipContent>
          </Tooltip>
        </ButtonGroup>
        {action && (
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2 max-sm:[&_[data-slot=button]]:size-8 max-sm:[&_[data-slot=button]]:px-0">
            {action}
          </div>
        )}
      </div>
      {refreshError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>Unable to refresh. Try again.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
