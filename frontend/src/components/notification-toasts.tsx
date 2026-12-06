import { lazy, Suspense } from "react";

const Toaster = lazy(() =>
  import("@/components/ui/toast").then(({ Toaster }) => ({ default: Toaster }))
);

export function NotificationToasts() {
  return (
    <Suspense fallback={null}>
      <Toaster />
    </Suspense>
  );
}
