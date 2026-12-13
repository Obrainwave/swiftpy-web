"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { getApiErrorMessage } from "@/app/api/error";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { formatMinorCurrency } from "@/lib/money";
import { useReaderSubscriptionMutations } from "../../hooks/useBlog";
import type { PublicViewerSubscriptionDto } from "../../types/blog.type";

function safeReturnTo(raw: string | null): string {
  if (!raw) return "/blog";
  const cleaned = raw.trim();
  if (!cleaned.startsWith("/") || cleaned.startsWith("//") || cleaned.includes("://")) {
    return "/blog";
  }
  return cleaned;
}

export default function SubscribeCallbackClient() {
  const searchParams = useSearchParams();
  const reference = searchParams.get("reference") ?? searchParams.get("trxref") ?? "";
  const returnTo = safeReturnTo(searchParams.get("returnTo"));
  const { verifyPaid } = useReaderSubscriptionMutations();

  const [status, setStatus] = useState<"verifying" | "success" | "error">(
    reference ? "verifying" : "error",
  );
  const [errorMessage, setErrorMessage] = useState(
    reference ? "" : "Missing Paystack payment reference.",
  );
  const [verifiedData, setVerifiedData] = useState<{
    subscription: PublicViewerSubscriptionDto;
    grossAmountMinor: number;
    currency: string;
  } | null>(null);
  const verifiedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!reference || verifiedRef.current === reference) return;
    verifiedRef.current = reference;
    let active = true;

    void verifyPaid
      .mutateAsync(reference)
      .then((res) => {
        if (!active) return;
        setVerifiedData({
          subscription: res.subscription,
          grossAmountMinor: res.transaction.gross_amount_minor,
          currency: res.transaction.currency,
        });
        setStatus("success");
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          getApiErrorMessage(err, "Unable to verify Paystack subscription payment."),
        );
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [reference, verifyPaid]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4 py-12">
      <section className="w-full rounded-2xl border border-border bg-surface p-7 text-center shadow-sm">
        {status === "verifying" ? (
          <div className="space-y-3">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
            <h1 className="text-xl font-bold text-foreground">
              Confirming your subscription...
            </h1>
            <p className="text-sm text-foreground-muted">
              Verifying transaction <span className="font-mono">{reference}</span> with Paystack.
            </p>
          </div>
        ) : status === "success" && verifiedData ? (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              Paid subscription active!
            </h1>
            <p className="text-sm text-foreground-muted">
              Thank you for supporting{" "}
              <strong className="text-foreground">
                {verifiedData.subscription.author?.display_name ||
                  verifiedData.subscription.author?.name ||
                  "this author"}
              </strong>
              . Full monthly subscriber access is now unlocked.
            </p>
            <div className="rounded-xl border border-border bg-background-alt p-4 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-foreground-muted">Amount paid</span>
                <span className="font-semibold text-foreground">
                  {formatMinorCurrency(
                    verifiedData.grossAmountMinor,
                    verifiedData.currency,
                  )}
                  /mo
                </span>
              </div>
              {verifiedData.subscription.current_period_end && (
                <div className="flex justify-between">
                  <span className="text-foreground-muted">Next billing date</span>
                  <span className="font-semibold text-foreground">
                    {new Date(
                      verifiedData.subscription.current_period_end,
                    ).toLocaleDateString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-foreground-muted">Reference</span>
                <span className="font-mono text-foreground">{reference}</span>
              </div>
            </div>
            <div className="pt-2">
              <GradientButton size="md" rounded="md" href={returnTo} fullWidth>
                Continue reading
              </GradientButton>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-600 dark:text-red-400">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-foreground">
              Verification unsuccessful
            </h1>
            <p className="text-sm text-foreground-muted">{errorMessage}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href={returnTo}
                className="rounded-lg border border-border bg-background-alt px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface"
              >
                Return to article
              </Link>
              <Link
                href="/blog"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90"
              >
                Browse blog
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
