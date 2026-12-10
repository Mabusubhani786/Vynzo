import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Folder } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DataCardProps {
  title: string;
  description?: string;
  meta?: string;
  to: string;
}

export function DataCard({ title, description, meta, to }: DataCardProps) {
  return (
    <Link to={to} className="group block min-w-0 rounded-xl">
      <Card size="sm" className="h-full transition-colors group-hover:ring-ring">
        <CardHeader>
          <span className="mb-2 grid size-9 place-items-center rounded-md bg-muted text-muted-foreground">
            <Folder className="size-4" aria-hidden="true" />
          </span>
          <CardAction><ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" /></CardAction>
          <CardTitle className="wrap-anywhere">{title}</CardTitle>
          {description ? (
            <CardDescription className="line-clamp-2 wrap-anywhere">{description}</CardDescription>
          ) : null}
          {meta && <Badge variant="outline" className="mt-1">{meta}</Badge>}
        </CardHeader>
      </Card>
    </Link>
  );
}
