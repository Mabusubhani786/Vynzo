import type { ReactElement, ReactNode, RefObject } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";

interface RecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  trigger?: ReactElement;
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function RecordDialog({
  open,
  onOpenChange,
  title,
  description,
  trigger,
  initialFocus,
  children,
}: RecordDialogProps) {
  const mobile = useIsMobile();

  if (mobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        {trigger && <DrawerTrigger render={trigger} />}
        <DrawerContent initialFocus={initialFocus} className="[--drawer-content-max-height:90dvh]">
          <DrawerHeader className="text-left">
            <div className="flex items-start justify-between gap-3">
              <DrawerTitle className="wrap-anywhere">{title}</DrawerTitle>
              <DrawerClose
                render={<Button type="button" size="sm" variant="ghost" />}
              >
                Close
              </DrawerClose>
            </div>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-6 select-text">
            {children}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent initialFocus={initialFocus} className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="pr-8">
          <DialogTitle className="wrap-anywhere">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
