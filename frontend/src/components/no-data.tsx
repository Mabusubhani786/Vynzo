import { Inbox } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

interface NoDataProps {
  text: string;
}

export function NoData({ text }: NoDataProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Empty className="w-full max-w-sm">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>No data available</EmptyTitle>
          <EmptyDescription>{text}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
