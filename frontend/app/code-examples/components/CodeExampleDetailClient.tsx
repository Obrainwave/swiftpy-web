"use client";

import Link from "next/link";
import { createElement, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { DocsCodeBlock } from "@/app/docs/components/DocsCodeBlock";
import { getPublicDocGroupsApi } from "@/app/docs/api/docs.api";
import { getDocGroupIcon } from "@/lib/docs/group-icons";
import { markdownToHtml } from "@/lib/editor/markdown";
import { getPublicCodeExample } from "../api/code-examples.api";
import type { PublicCodeExample } from "../types/code-example.type";
import { CodeExamplesLayout } from "./CodeExamplesLayout";

interface CodeExampleDetailClientProps {
  slug: string;
}

function getCategoryName(
  example: PublicCodeExample,
  groups: Awaited<ReturnType<typeof getPublicDocGroupsApi>>
): string {
  return (
    groups.find((group) =>
      group.docs?.some((doc) => doc.id === example.doc_id)
    )?.name ?? "Code Examples"
  );
}

function DocGroupIcon({
  name,
  className,
}: {
  name: string | null | undefined;
  className: string;
}) {
  return (
    <span aria-hidden="true">
      {createElement(getDocGroupIcon(name), { className })}
    </span>
  );
}

export default function CodeExampleDetailClient({
  slug,
}: CodeExampleDetailClientProps) {
  const exampleQuery = useQuery({
    queryKey: ["public-code-examples", slug],
    queryFn: ({ signal }) => getPublicCodeExample(slug, signal),
    retry: false,
    staleTime: 60_000,
  });
  const groupsQuery = useQuery({
    queryKey: ["public-docs", "groups"],
    queryFn: getPublicDocGroupsApi,
    retry: false,
    staleTime: 60_000,
  });
  const example = exampleQuery.data;
  const explanationHtml = useMemo(
    () => markdownToHtml(example?.content ?? ""),
    [example?.content]
  );
  const category = example
    ? getCategoryName(example, groupsQuery.data ?? [])
    : "";
  const tocItems = useMemo(
    () => [
      { id: "example-code", label: "Code" },
      ...(example?.content
        ? [{ id: "example-explanation", label: "Explanation" }]
        : []),
    ],
    [example?.content]
  );

  return (
    <CodeExamplesLayout tocItems={tocItems}>
      {exampleQuery.isLoading ? (
        <div className="animate-pulse space-y-4" aria-busy="true">
          <div className="h-4 w-36 rounded bg-background-alt" />
          <div className="h-10 w-2/3 rounded bg-background-alt" />
          <div className="h-48 rounded-xl bg-background-alt" />
        </div>
      ) : exampleQuery.error || !example ? (
        <div className="rounded-xl border border-border bg-surface px-5 py-10 text-center">
          <h1 className="text-xl font-bold text-foreground">
            Example unavailable
          </h1>
          <p className="mt-2 text-sm text-foreground-muted">
            This code example could not be found or loaded.
          </p>
          <Link
            href="/code-examples"
            className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to code examples
          </Link>
        </div>
      ) : (
        <>
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center gap-2 text-xs sm:text-[13px]"
          >
            <Link
              href="/docs"
              className="font-medium text-accent transition-colors hover:text-accent/80"
            >
              Guides
            </Link>
            <span className="text-foreground-muted/50">&gt;</span>
            <Link
              href="/code-examples"
              className="font-medium text-accent transition-colors hover:text-accent/80"
            >
              Code Examples
            </Link>
            <span className="text-foreground-muted/50">&gt;</span>
            <span className="text-foreground-muted">{example.title}</span>
          </nav>

          <header className="border-b border-border pb-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-accent">
              <DocGroupIcon name={example.icon} className="h-4 w-4" />
              <span>{category}</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              {example.title}
            </h1>
            {example.github_url && (
              <a
                href={example.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
              >
                View source on GitHub
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </header>

          <section id="example-code" className="scroll-mt-24 pt-6">
            <h2 className="mb-3 text-xl font-bold text-foreground">Code</h2>
            <DocsCodeBlock
              snippet={{
                language: "python",
                label: "Python",
                code: example.code,
              }}
            />
          </section>

          {example.content && (
            <section
              id="example-explanation"
              className="published-content scroll-mt-24 mt-7 border-t border-border pt-5"
            >
              <h2 className="mb-3 text-xl font-bold text-foreground">
                Explanation
              </h2>
              <div
                className="text-sm leading-7 text-foreground-muted"
                dangerouslySetInnerHTML={{ __html: explanationHtml }}
              />
            </section>
          )}
        </>
      )}
    </CodeExamplesLayout>
  );
}
