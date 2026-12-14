"use client";

import { createElement, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Lightbulb, Leaf, Rocket } from "lucide-react";
import { PublishedCodeBlock } from "@/app/components/editor/PublishedCodeBlock";
import { getPublicDocGroupsApi } from "@/app/docs/api/docs.api";
import type { PublicDocGroupDto } from "@/app/docs/types/docs.type";
import { getDocGroupIcon } from "@/lib/docs/group-icons";
import { getPublicCodeExamples } from "../api/code-examples.api";
import type { PublicCodeExample } from "../types/code-example.type";
import { CodeExamplesLayout } from "./CodeExamplesLayout";

const EMPTY_EXAMPLES: PublicCodeExample[] = [];
const EMPTY_GROUPS: PublicDocGroupDto[] = [];

interface ExampleCategory {
  name: string;
  slug: string;
}

function getCategory(
  example: PublicCodeExample,
  groups: PublicDocGroupDto[]
): ExampleCategory {
  const group = groups.find((candidate) =>
    candidate.docs?.some((doc) => doc.id === example.doc_id)
  );
  return {
    name: group?.name ?? "General",
    slug: group?.slug ?? "general",
  };
}

function getPlainText(content: string | null): string {
  return (content ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function DocGroupIcon({
  name,
  className,
}: {
  name: string | null;
  className: string;
}) {
  return (
    <span aria-hidden="true">
      {createElement(getDocGroupIcon(name), { className })}
    </span>
  );
}

function ExampleCard({
  example,
  category,
}: {
  example: PublicCodeExample;
  category: ExampleCategory;
}) {
  const description = getPlainText(example.content);

  return (
    <article
      id={`example-${example.slug}`}
      className="scroll-mt-24 rounded-xl border border-border bg-surface p-3 shadow-2xs transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md sm:p-4"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <DocGroupIcon name={example.icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold leading-snug text-foreground">
            {example.title}
          </h2>
          {/* {description && (
            <p className="mt-1 text-[13px] leading-5 text-foreground-muted">
              {description}
            </p>
          )} */}
        </div>
      </div>

      <PublishedCodeBlock
        snippet={{
          language: "python",
          label: "Python",
          code: example.code,
        }}
        className="mt-3 !my-0 [&_pre]:max-h-24 [&_pre]:overflow-hidden [&_pre]:p-3 [&_pre]:text-xs"
      />

      <Link
        href={`/code-examples/${encodeURIComponent(example.slug)}`}
        className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-primary/80"
      >
        View example
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>

      <span className="sr-only">{category.name}</span>
    </article>
  );
}

export default function CodeExamplesClient() {
  const [activeCategory, setActiveCategory] = useState("all");
  const examplesQuery = useQuery({
    queryKey: ["public-code-examples"],
    queryFn: ({ signal }) => getPublicCodeExamples(signal),
    retry: false,
    staleTime: 60_000,
  });
  const groupsQuery = useQuery({
    queryKey: ["public-docs", "groups"],
    queryFn: getPublicDocGroupsApi,
    retry: false,
    staleTime: 60_000,
  });
  const examples = examplesQuery.data ?? EMPTY_EXAMPLES;
  const groups = groupsQuery.data ?? EMPTY_GROUPS;

  const categories = useMemo(() => {
    const unique = new Map<string, ExampleCategory>();
    examples.forEach((example) => {
      const category = getCategory(example, groups);
      unique.set(category.slug, category);
    });
    return [...unique.values()];
  }, [examples, groups]);

  const filteredExamples = useMemo(
    () =>
      activeCategory === "all"
        ? examples
        : examples.filter(
            (example) => getCategory(example, groups).slug === activeCategory
          ),
    [activeCategory, examples, groups]
  );

  const tocItems = useMemo(
    () =>
      filteredExamples.map((example) => ({
        id: `example-${example.slug}`,
        label: example.title,
      })),
    [filteredExamples]
  );

  return (
    <CodeExamplesLayout tocItems={tocItems}>
      <nav
        aria-label="Breadcrumb"
        className="mb-3 flex items-center gap-2 text-xs sm:text-[13px]"
      >
        <Link
          href="/docs"
          className="font-medium text-primary transition-colors hover:text-primary/80"
        >
          Guides
        </Link>
        <span className="text-foreground-muted/50">&gt;</span>
        <span className="text-foreground-muted">Code Examples</span>
      </nav>

      <header>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Code Examples
        </h1>
        <p className="mt-2 text-sm leading-6 text-foreground-muted sm:text-[15px]">
          Explore practical examples of SwiftPY features with real-world use
          cases.
        </p>
      </header>

      <div className="mt-5 flex items-center gap-2.5 rounded-lg border border-primary/15 bg-primary/10 px-3.5 py-3 text-[13px] leading-5 text-foreground sm:px-4">
        <Lightbulb className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          <span className="font-bold">Tip:</span> All examples are written in
          Python and follow SwiftPY conventions.
        </p>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          aria-pressed={activeCategory === "all"}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeCategory === "all"
              ? "bg-primary text-white shadow-sm"
              : "bg-background-alt text-foreground hover:bg-border/70"
          }`}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            onClick={() => setActiveCategory(category.slug)}
            aria-pressed={activeCategory === category.slug}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeCategory === category.slug
                ? "bg-primary text-white shadow-sm"
                : "bg-background-alt text-foreground hover:bg-border/70"
            }`}
          >
            {category.name}
          </button>
        ))}
      </div>

      {examplesQuery.isLoading ? (
        <div
          className="mt-4 grid gap-3 sm:grid-cols-2"
          aria-label="Loading code examples"
          aria-busy="true"
        >
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-xl border border-border bg-background-alt"
            />
          ))}
        </div>
      ) : examplesQuery.error ? (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-border bg-surface px-4 py-8 text-center text-sm text-foreground-muted"
        >
          Unable to load code examples. Please try again later.
        </p>
      ) : filteredExamples.length === 0 ? (
        <p className="mt-6 rounded-xl border border-border bg-surface px-4 py-8 text-center text-sm text-foreground-muted">
          {examples.length === 0
            ? "No code examples have been published yet."
            : "No examples are available in this category."}
        </p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {filteredExamples.map((example) => (
            <ExampleCard
              key={example.id}
              example={example}
              category={getCategory(example, groups)}
            />
          ))}
        </div>
      )}

      <section className="relative mt-6 overflow-hidden rounded-xl border border-primary/15 bg-primary/10 px-4 py-4 sm:px-6 sm:py-5">
        <div className="pointer-events-none absolute -bottom-5 -left-3 flex -rotate-12 gap-1 text-primary/20">
          <Leaf className="h-16 w-16" />
          <Leaf className="mt-3 h-12 w-12 rotate-45" />
        </div>
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:pl-16">
          <div className="flex items-start gap-3">
            <Rocket
              className="mt-0.5 h-5 w-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Ready to try these examples?
              </h2>
              <p className="mt-1 text-xs leading-5 text-foreground-muted">
                Check out our full guides for more detailed tutorials and best
                practices.
              </p>
            </div>
          </div>
          <Link
            href="/docs/quick-start"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-4 py-2 text-xs font-bold text-white transition-all hover:brightness-105"
          >
            Browse Guides
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </CodeExamplesLayout>
  );
}
