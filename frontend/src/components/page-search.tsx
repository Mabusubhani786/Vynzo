import { useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { NoData } from "@/components/no-data";
import { RecordDialog } from "@/components/record-dialog";
import { menuLinkOptions, menuLinks } from "@/config/menu";
import { useWorkspaceMenu } from "@/features/workspace/use-workspace-menu";
import { useWorkspaces } from "@/features/workspace/context";
import { useAppStore } from "@/store/app-store";
import { cn } from "@/lib/utils";

export function PageSearch({ triggerClassName }: { triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const member = useAppStore((store) => store.member);
  const { workspace, role } = useWorkspaceMenu();
  const { workspaces } = useWorkspaces();
  const navigate = useNavigate();

  const sections = member
    ? [
        ...menuLinks(member.role_code, "account"),
        ...(workspace ? menuLinks(role, "workspace") : []),
      ]
    : [];

  return (
    <RecordDialog
      open={open}
      onOpenChange={setOpen}
      initialFocus={input}
      title="Search Vynzo"
      description={
        member
          ? "Find a page or workspace you can open."
          : "Find a public Vynzo page."
      }
      trigger={
        <Button
          type="button"
          variant="outline"
          aria-label="Search"
          className={cn("min-w-0 justify-start sm:w-40", triggerClassName)}
        >
          <Search data-icon="inline-start" aria-hidden="true" />
          <span className="max-[359px]:sr-only">Search</span>
        </Button>
      }
    >
      {open && (
        <Command label="Search Vynzo">
          <CommandInput
            ref={input}
            aria-label="Search pages and workspaces"
            placeholder="Search pages and workspaces…"
          />
          <CommandList>
            <CommandEmpty>
              <NoData text="No matching pages or workspaces." />
            </CommandEmpty>
            <CommandGroup heading="Pages">
              {member ? (
                sections.map(({ id, title, to, icon: Icon }) => {
                  const destination = menuLinkOptions(
                    to,
                    workspace?.workspace_id
                  );
                  if (!destination) return null;
                  return (
                    <CommandItem
                      key={to}
                      value={to}
                      keywords={[title, id]}
                      onSelect={() => {
                        setOpen(false);
                        void navigate(destination);
                      }}
                    >
                      <Icon aria-hidden="true" />
                      {title}
                    </CommandItem>
                  );
                })
              ) : (
                <>
                  <CommandItem
                    onSelect={() => {
                      setOpen(false);
                      void navigate({ to: "/sign-in" });
                    }}
                  >
                    Sign in
                  </CommandItem>
                  <CommandItem
                    onSelect={() => {
                      setOpen(false);
                      void navigate({ to: "/sign-up" });
                    }}
                  >
                    Sign up
                  </CommandItem>
                </>
              )}
            </CommandGroup>
            {member && workspaces.length > 0 && (
              <CommandGroup heading="Workspaces">
                {workspaces.map((item) => (
                  <CommandItem
                    key={item.workspace_id}
                    value={item.workspace_id}
                    keywords={[item.name]}
                    onSelect={() => {
                      setOpen(false);
                      void navigate({
                        to: "/workspaces/$workspaceId",
                        params: { workspaceId: item.workspace_id },
                      });
                    }}
                  >
                    {item.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      )}
    </RecordDialog>
  );
}
