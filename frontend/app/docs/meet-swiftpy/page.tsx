import { Suspense } from "react";
import type { Metadata } from "next";
import DocsClient from "../components/DocsClient";
import { DocsServerView } from "../components/DocsServerView";

export const metadata: Metadata = {
  title: "Meet SwiftPY — SwiftPY Documentation",
  description: "Meet the Python framework for building modern APIs and applications.",
  alternates: { canonical: "/docs/meet-swiftpy" },
};

export default function MeetSwiftPYPage() {
  return (
    <Suspense fallback={<DocsClient standalonePage="meet-swiftpy" />}>
      <DocsServerView standalonePage="meet-swiftpy" />
    </Suspense>
  );
}
