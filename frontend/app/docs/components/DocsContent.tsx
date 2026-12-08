"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/app/components/utils/Icons";
import type { DocPageData, DocVersionOption } from "../types/docs.type";
import { DocsCodeBlock } from "./DocsCodeBlock";
import { DocsFeaturesGrid } from "./DocsFeaturesGrid";
import { DocsHeroBanner } from "./DocsHeroBanner";
import { VersionSelect } from "./VersionSelect";
import { decodeHtmlEntities } from "@/lib/editor/markdown";

type RenderedSegment =
  | { kind: "html"; html: string }
  | { kind: "code"; language: string; label: string; code: string };

function splitRenderedHtmlBlocks(html: string): RenderedSegment[] {
  const segments: RenderedSegment[] = [];
  const codeBlockRegex =
    /<pre[^>]*><code(?:\s+[^>]*class="[^"]*\blanguage-([^"\s]+)[^"]*"[^>]*)?>([\s\S]*?)<\/code><\/pre>/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = codeBlockRegex.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const before = html.slice(lastIndex, match.index).trim();
      if (before) {
        segments.push({ kind: "html", html: before });
      }
    }

    const rawLang = (match[1] || "plaintext").trim();
    const label =
      rawLang === "python"
        ? "Python"
        : rawLang === "plaintext" || rawLang === "text"
          ? "Code"
          : rawLang.toUpperCase();
    segments.push({
      kind: "code",
      language: rawLang,
      label,
      code: decodeHtmlEntities(match[2]).replace(/\n$/, ""),
    });
    lastIndex = codeBlockRegex.lastIndex;
  }

  if (lastIndex < html.length) {
    const remaining = html.slice(lastIndex).trim();
    if (remaining) {
      segments.push({ kind: "html", html: remaining });
    }
  }

  return segments;
}

interface NavDocRef {
  groupSlug: string;
  groupName: string;
  docSlug: string;
  title: string;
}

interface DocsContentProps {
  doc: DocPageData;
  versions: DocVersionOption[];
  selectedVersionSlug: string;
  onSelectVersion: (slug: string) => void;
  onSelectDoc: (groupSlug: string, docSlug: string) => void;
  prevDoc: NavDocRef | null;
  nextDoc: NavDocRef | null;
  standalone?: boolean;
}

export function DocsContent({
  doc,
  versions,
  selectedVersionSlug,
  onSelectVersion,
  onSelectDoc,
  prevDoc,
  nextDoc,
  standalone = false,
}: DocsContentProps) {
  const renderedSegments = useMemo(
    () => (doc.renderedHtml ? splitRenderedHtmlBlocks(doc.renderedHtml) : []),
    [doc.renderedHtml]
  );
  const groupDescriptionSegments = useMemo(
    () => doc.renderedGroupDescription
      ? splitRenderedHtmlBlocks(doc.renderedGroupDescription)
      : [],
    [doc.renderedGroupDescription]
  );

  const handleViewExample = () => {
    const targetId = doc.exampleAnchorId || "introduction";
    const element = document.getElementById(targetId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <article className="min-w-0 w-full flex-1 px-2 py-4 sm:px-4 sm:py-5 lg:px-8 xl:px-10">
      {/* Top Breadcrumb + Version Selector Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs sm:text-[13px]"
        >
          <Link
            href="/"
            aria-label="SwiftPY Home"
            className="inline-flex items-center text-foreground-muted transition-colors hover:text-foreground"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>
          <span className="text-foreground-muted/40">/</span>
          <Link
            href="/docs"
            className="text-foreground-muted transition-colors hover:text-foreground"
          >
            Documentation
          </Link>
          <span className="text-foreground-muted/40">/</span>
          {!standalone && (
            <>
              <span className="text-foreground-muted">{doc.groupName}</span>
              <span className="text-foreground-muted/40">/</span>
            </>
          )}
          <span className="font-semibold text-foreground">{doc.title}</span>
        </nav>

        <div className="hidden lg:block">
          <VersionSelect
            versions={versions}
            selectedSlug={selectedVersionSlug}
            onSelect={onSelectVersion}
            ariaLabel="Switch documentation version"
          />
        </div>
      </div>

      {/* Hero Banner Card */}
      <DocsHeroBanner doc={doc} onViewExample={handleViewExample} showActions={!standalone} />

      {/* Main Documentation Content */}
      <div className="mt-8 space-y-8">
        {groupDescriptionSegments.length > 0 && (
          <div className="space-y-5">
            {groupDescriptionSegments.map((segment, index) =>
              segment.kind === "code" ? (
                <DocsCodeBlock
                  key={`code-${index}`}
                  snippet={{
                    language: segment.language,
                    label: segment.label,
                    code: segment.code,
                  }}
                />
              ) : (
                <div
                  key={`html-${index}`}
                  className="published-content max-w-none"
                  dangerouslySetInnerHTML={{ __html: segment.html }}
                />
              )
            )}
          </div>
        )}
        {doc.renderedHtml ? (
          <div id="overview" className="scroll-mt-24 space-y-5">
            {renderedSegments.map((segment, index) =>
              segment.kind === "code" ? (
                <DocsCodeBlock
                  key={`code-${index}`}
                  snippet={{
                    language: segment.language,
                    label: segment.label,
                    code: segment.code,
                  }}
                />
              ) : (
                <div
                  key={`html-${index}`}
                  className="published-content max-w-none"
                  dangerouslySetInnerHTML={{ __html: segment.html }}
                />
              )
            )}
          </div>
        ) : (
          <>
            {/* Introduction / Overview Section */}
            <section id="introduction" className="scroll-mt-24 space-y-4">
              <h2 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-foreground">
                {doc.introHeading}
              </h2>
              <p className="text-sm sm:text-[15px] leading-7 text-foreground-muted">
                {doc.introBody}
              </p>

              {doc.codeSnippet.code && (
                <div className="pt-1">
                  <DocsCodeBlock snippet={doc.codeSnippet} />
                </div>
              )}
            </section>

            {/* Key Features 4-Column Grid */}
            <DocsFeaturesGrid
              heading={doc.featuresHeading}
              features={doc.features}
            />

            {/* Additional Subsections matching On This Page TOC */}
            {doc.sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-24 space-y-4 border-t border-border/60 pt-7"
              >
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                  {section.title}
                </h2>
                <p className="text-sm sm:text-[15px] leading-7 text-foreground-muted">
                  {section.description}
                </p>

                {section.code && <DocsCodeBlock snippet={section.code} />}

                {section.children && section.children.length > 0 && (
                  <div className="space-y-6 pt-2">
                    {section.children.map((sub) => (
                      <div
                        key={sub.id}
                        id={sub.id}
                        className="scroll-mt-24 space-y-3"
                      >
                        <h3 className="text-lg font-bold tracking-tight text-foreground">
                          {sub.title}
                        </h3>
                        <p className="text-sm sm:text-[15px] leading-7 text-foreground-muted">
                          {sub.description}
                        </p>
                        {sub.code && <DocsCodeBlock snippet={sub.code} />}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </>
        )}

        {/* Previous / Next Pagination Links */}
        {(prevDoc || nextDoc) && (
          <nav
            aria-label="Documentation pagination"
            className="grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-2"
          >
            {prevDoc ? (
              <Link
                href={`/docs/${encodeURIComponent(prevDoc.groupSlug)}/${encodeURIComponent(prevDoc.docSlug)}`}
                onClick={() => onSelectDoc(prevDoc.groupSlug, prevDoc.docSlug)}
                className="group flex flex-col items-start rounded-xl border border-border bg-surface p-4 text-left transition-all hover:border-primary/40 hover:bg-background-alt/50"
              >
                <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground-muted">
                  <ChevronLeftIcon className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                  <span>Previous</span>
                </span>
                <span className="mt-1 text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                  {prevDoc.groupName} · {prevDoc.title}
                </span>
              </Link>
            ) : (
              <div />
            )}

            {nextDoc && (
              <Link
                href={`/docs/${encodeURIComponent(nextDoc.groupSlug)}/${encodeURIComponent(nextDoc.docSlug)}`}
                onClick={() => onSelectDoc(nextDoc.groupSlug, nextDoc.docSlug)}
                className="group flex flex-col items-end rounded-xl border border-border bg-surface p-4 text-right transition-all hover:border-primary/40 hover:bg-background-alt/50"
              >
                <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground-muted">
                  <span>Next</span>
                  <ChevronRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-1 text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                  {nextDoc.groupName} · {nextDoc.title}
                </span>
              </Link>
            )}
          </nav>
        )}
      </div>
    </article>
  );
}
