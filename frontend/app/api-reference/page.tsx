import type { Metadata } from "next";
import ApiReferenceClient from "./components/ApiReferenceClient";

export const metadata: Metadata = {
  title: "API Reference — SwiftPY",
  description: "Explore the SwiftPY API reference.",
  alternates: { canonical: "/api-reference" },
};

export default function ApiReferencePage() {
  return <ApiReferenceClient />;
}
