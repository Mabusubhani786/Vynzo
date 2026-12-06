import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

interface NoDataProps {
  text: string;
  title?: string;
  fill?: boolean;
}

export function NoData({ text, title, fill = false }: NoDataProps) {
  return (
    <div className={cn("grid min-w-0", fill && "flex-1")}>
      <Empty className="min-h-40 border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>{title ?? text}</EmptyTitle>
          {title && <EmptyDescription>{text}</EmptyDescription>}
        </EmptyHeader>
      </Empty>
    </div>
  );
}
