import type { Metadata } from "next";
import MeetSwiftPYPage from "./meet-swiftpy/page";

export const metadata: Metadata = {
  title: "Meet SwiftPY — SwiftPY Documentation",
  description:
    "A new-generation Python framework uniting FastAPI-grade async routing, an expressive Active Record ORM, and a native AI & RAG stack in one coherent system.",
  alternates: { canonical: "/docs" },
};

export default function DocsPage() {
  return <MeetSwiftPYPage />;
}
