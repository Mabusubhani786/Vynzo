import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
    <Link
      to={to}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="truncate">{title}</CardTitle>
          {description ? (
            <CardDescription className="line-clamp-2">{description}</CardDescription>
          ) : null}
        </CardHeader>
        {meta ? (
          <CardContent>
            <p className="text-xs text-muted-foreground">{meta}</p>
          </CardContent>
        ) : null}
        <CardFooter className="text-xs text-muted-foreground">
          View details
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </CardFooter>
      </Card>
    </Link>
  );
}
