"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/app/components/utils/Button";

export default function ShareArticle() {
  const [message, setMessage] = useState("");

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Link copied.");
    } catch {
      setMessage("Could not copy the link. Copy it from your browser's address bar.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={copyLink}
        leftIcon={
          message === "Link copied." ? (
            <Check className="h-4 w-4 text-accent" />
          ) : (
            <Link2 className="h-4 w-4" />
          )
        }
      >
        Copy link
      </Button>
      <p role="status" className="text-xs text-foreground-muted">{message}</p>
    </div>
  );
}
