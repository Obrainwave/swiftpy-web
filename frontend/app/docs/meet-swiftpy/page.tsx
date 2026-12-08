import { Suspense } from "react";
import type { Metadata } from "next";
import DocsClient from "../components/DocsClient";
import { DocsServerView } from "../components/DocsServerView";

export const metadata: Metadata = {
  title: "Meet SwiftPY — SwiftPY Documentation",
  description:
    "A new-generation Python framework uniting FastAPI-grade async routing, an expressive Active Record ORM, and a native AI & RAG stack in one coherent system.",
  alternates: { canonical: "/docs/meet-swiftpy" },
};

export default function MeetSwiftPYPage() {
  return (
    <Suspense fallback={<DocsClient standalonePage="meet-swiftpy" />}>
      <DocsServerView standalonePage="meet-swiftpy" />
    </Suspense>
  );
}
