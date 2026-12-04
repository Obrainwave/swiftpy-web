import type { Metadata } from "next";
import CodeExamplesClient from "./components/CodeExamplesClient";

export const metadata: Metadata = {
  title: "Code Examples — SwiftPY",
  description:
    "Explore practical SwiftPY code examples with real-world use cases.",
  alternates: { canonical: "/code-examples" },
};

export default function CodeExamplesPage() {
  return <CodeExamplesClient />;
}
