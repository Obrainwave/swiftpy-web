import { Suspense } from "react";
import SubscribeCallbackClient from "./SubscribeCallbackClient";

export const instant = false;

export default function SubscribeCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-lg px-4 py-16 text-center text-sm text-foreground-muted">
          Verifying Paystack subscription...
        </div>
      }
    >
      <SubscribeCallbackClient />
    </Suspense>
  );
}
