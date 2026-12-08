import { Suspense } from "react";
import type { Metadata } from "next";
import DocsClient from "../components/DocsClient";
import { DocsServerView } from "../components/DocsServerView";

export const metadata: Metadata = {
  title: "Quick Start — SwiftPY Documentation",
  description:
    "Install SwiftPY, scaffold your first project with the CLI, start the dev server, and ship your first async API endpoint in under 2 minutes.",
  alternates: { canonical: "/docs/quick-start" },
};

export default function QuickStartPage() {
  return (
    <Suspense fallback={<DocsClient standalonePage="quick-start" />}>
      <DocsServerView standalonePage="quick-start" />
    </Suspense>
  );
}
