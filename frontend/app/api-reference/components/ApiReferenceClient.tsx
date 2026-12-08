"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Copy } from "lucide-react";
import { getPublicDocGroupsApi } from "@/app/docs/api/docs.api";
import { addHeadingIds, markdownToHtml } from "@/lib/editor/markdown";
import { getPublicApiReferences } from "../api/api-reference.api";
import type { PublicApiReference } from "../types/api-reference.type";
import { ApiReferenceLayout } from "./ApiReferenceLayout";

const EMPTY_REFERENCES: PublicApiReference[] = [];

function CopyButton({ value, label, buttonLabel = "Copy" }: { value: string; label: string; buttonLabel?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs transition hover:bg-background-alt/20"
    >
      {status === "copied" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{status === "copied" ? "Copied" : status === "error" ? "Copy failed" : buttonLabel}</span>
    </button>
  );
}

function MarkdownSection({ id, title, html }: { id: string; title: string; html: string }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="text-base font-bold text-foreground">{title}</h2>
      <div className="published-content max-w-none overflow-x-auto text-sm text-foreground" dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}

function QuickExample({ content, html }: { content: string; html: string }) {
  return (
    <section id="quick-example" className="scroll-mt-24">
      <h2 className="mb-2 text-base font-bold text-foreground">Quick example</h2>
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex justify-end text-foreground-muted">
          <CopyButton value={content} label="example Markdown" buttonLabel="Copy Markdown" />
        </div>
        <div className="published-content max-w-none overflow-x-auto text-sm text-foreground" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </section>
  );
}

export default function ApiReferenceClient({ slug }: { slug?: string }) {
  const referencesQuery = useQuery({
    queryKey: ["public-api-references"],
    queryFn: ({ signal }) => getPublicApiReferences(signal),
    retry: false,
    staleTime: 60_000,
  });
  const groupsQuery = useQuery({
    queryKey: ["public-docs", "groups"],
    queryFn: getPublicDocGroupsApi,
    retry: false,
    staleTime: 60_000,
  });
  const references = referencesQuery.data ?? EMPTY_REFERENCES;
  const reference = slug ? references.find((item) => item.slug === slug) : references[0];
  const index = reference ? references.findIndex((item) => item.id === reference.id) : -1;
  const group = groupsQuery.data?.find((item) => item.docs?.some((doc) => doc.id === reference?.doc_id));
  const formatted = useMemo(() => {
    if (!reference) return null;
    const render = (content: string | null, prefix: string) =>
      addHeadingIds(markdownToHtml(content ?? ""), {
        prefix: `${prefix}-heading-`,
        levels: [1, 2, 3, 4, 5, 6],
        decodeLabels: true,
      });
    return {
      quick_example: render(reference.quick_example, "quick-example"),
      properties: render(reference.properties, "properties"),
      methods: render(reference.methods, "methods"),
      validation: render(reference.validation, "validation"),
      examples: render(reference.examples, "examples"),
    };
  }, [reference]);
  const tocItems = useMemo(() => {
    if (!reference || !formatted) return [];
    const section = (id: string, label: string, headings: { id: string; label: string }[]) => [
      { id, label },
      ...headings.map((heading) => ({ ...heading, depth: 1 })),
    ];
    return [
      { id: "overview", label: "Overview" },
      ...(reference.quick_example ? section("quick-example", "Quick example", formatted.quick_example.headings) : []),
      ...(reference.constructor_signature || reference.constructor_description ? [{ id: "constructor", label: "Constructor" }] : []),
      ...(reference.properties ? section("properties", "Properties", formatted.properties.headings) : []),
      ...(reference.methods ? section("methods", "Methods", formatted.methods.headings) : []),
      ...(reference.validation ? section("validation", "Validation", formatted.validation.headings) : []),
      ...(reference.examples ? section("examples", "Examples", formatted.examples.headings) : []),
    ];
  }, [reference, formatted]);

  return (
    <ApiReferenceLayout tocItems={tocItems} activeSlug={reference?.slug}>
      {referencesQuery.isLoading ? (
        <p role="status" className="py-8 text-sm text-foreground-muted">Loading API reference...</p>
      ) : referencesQuery.error ? (
        <p role="alert" className="rounded-xl border border-border bg-surface px-5 py-8 text-sm text-foreground-muted">Unable to load API references. Please try again later.</p>
      ) : !reference ? (
        <div className="rounded-xl border border-border bg-surface px-5 py-8">
          <h1 className="text-xl font-bold">{slug ? "API reference unavailable" : "API Reference"}</h1>
          <p className="mt-2 text-sm text-foreground-muted">{slug ? "This reference could not be found." : "No API references have been published yet."}</p>
          {slug && <Link href="/api-reference" className="mt-4 inline-block text-sm font-semibold text-primary hover:underline">View API references</Link>}
        </div>
      ) : (
        <div className="mx-auto max-w-4xl">
          <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium">
            <Link href="/api-reference" className="text-primary hover:underline">API Reference</Link>
            {group && <><span className="text-foreground-muted">/</span><span className="text-primary">{group.name}</span></>}
            <span className="text-foreground-muted">/</span>
            <span className="text-foreground-muted">{reference.name}</span>
          </nav>
          <header id="overview" className="scroll-mt-24 border-b border-border pb-4">
            <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">{reference.name}</h1>
            {reference.description && <p className="mt-2 text-sm leading-6 text-foreground-muted sm:text-base">{reference.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
              {group && <span className="rounded-full bg-primary px-2.5 py-1 text-white">{group.name}</span>}
              {reference.since_version && <span className="rounded-full bg-background-alt px-2.5 py-1 text-foreground">Since {reference.since_version}</span>}
            </div>
          </header>

          <div className="mt-4 space-y-5">
            {reference.quick_example && formatted && (
              <QuickExample content={reference.quick_example} html={formatted.quick_example.html} />
            )}
            {(reference.constructor_signature || reference.constructor_description) && (
              <section id="constructor" className="scroll-mt-24">
                <h2 className="mb-2 text-base font-bold text-foreground">Constructor</h2>
                {reference.constructor_signature && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background-alt px-3 py-1">
                    <code className="overflow-x-auto font-mono text-xs font-semibold text-primary">{reference.constructor_signature}</code>
                    <CopyButton value={reference.constructor_signature} label="constructor signature" />
                  </div>
                )}
                {reference.constructor_description && <p className="mt-2 text-sm text-foreground-muted">{reference.constructor_description}</p>}
              </section>
            )}
            {(["properties", "methods", "validation", "examples"] as const).map((field) =>
              reference[field] && formatted ? <MarkdownSection key={field} id={field} title={field.charAt(0).toUpperCase() + field.slice(1)} html={formatted[field].html} /> : null
            )}
          </div>

          <nav aria-label="API reference navigation" className="mt-6 flex items-start justify-between gap-4 border-t border-border pt-4 text-sm">
            {index > 0 ? (
              <Link href={`/api-reference/${encodeURIComponent(references[index - 1].slug)}`} className="inline-flex items-start gap-2 text-primary hover:underline"><ArrowLeft className="mt-0.5 h-4 w-4" /><span><span className="block text-xs text-foreground-muted">Previous</span>{references[index - 1].name}</span></Link>
            ) : <span />}
            {index < references.length - 1 && (
              <Link href={`/api-reference/${encodeURIComponent(references[index + 1].slug)}`} className="inline-flex items-start gap-2 text-right text-primary hover:underline"><span><span className="block text-xs text-foreground-muted">Next</span>{references[index + 1].name}</span><ArrowRight className="mt-0.5 h-4 w-4" /></Link>
            )}
          </nav>
        </div>
      )}
    </ApiReferenceLayout>
  );
}
