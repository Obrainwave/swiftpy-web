import { Suspense } from "react";
import type { Metadata } from "next";
import DocsClient from "./components/DocsClient";
import { DocsServerView } from "./components/DocsServerView";

export const metadata: Metadata = {
  title: "Documentation — SwiftPY",
  description:
    "Explore SwiftPY documentation: getting started, core concepts, routing, ORM, migrations, queues, and more.",
  alternates: { canonical: "/docs" },
};

export default function DocsPage() {
  return (
    <Suspense fallback={<DocsClient />}>
      <DocsServerView />
    </Suspense>
  );
}
