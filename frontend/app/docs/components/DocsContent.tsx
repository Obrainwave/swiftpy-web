"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/app/components/utils/Icons";
import type {
  DocBulletItem,
  DocCalloutBlock,
  DocCtaBlock,
  DocPageData,
  DocStepItem,
  DocTableBlock,
  DocVersionOption,
} from "../types/docs.type";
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

function SectionCallout({ callout }: { callout: DocCalloutBlock }) {
  return (
    <div className="rounded-xl border border-primary/25 bg-gradient-to-r from-primary/[0.06] via-secondary/[0.04] to-transparent p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-1 h-full min-h-[2.25rem] w-1 shrink-0 rounded-full bg-gradient-to-b from-primary to-secondary"
        />
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            {callout.label}
          </p>
          <p className="text-sm sm:text-[15px] leading-relaxed font-medium text-foreground">
            {callout.text}
          </p>
        </div>
      </div>
    </div>
  );
}

function SectionBullets({ bullets }: { bullets: DocBulletItem[] }) {
  return (
    <ul className="space-y-2.5 pl-1">
      {bullets.map((item, idx) => (
        <li
          key={item.title ?? idx}
          className="flex items-start gap-2.5 text-sm sm:text-[15px] leading-7 text-foreground-muted"
        >
          <span
            aria-hidden="true"
            className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-primary to-secondary"
          />
          <span>
            {item.title && (
              <strong className="font-semibold text-foreground">
                {item.title}:{" "}
              </strong>
            )}
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SectionSteps({ steps }: { steps: DocStepItem[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li
          key={step.title}
          className="flex items-start gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-2xs"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-xs font-bold text-white shadow-xs">
            {index + 1}
          </span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-bold text-foreground">{step.title}</p>
            <p className="text-sm leading-6 text-foreground-muted">
              {step.description}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function SectionTable({ table }: { table: DocTableBlock }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-2xs">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-background-alt/80">
            {table.headers.map((header) => (
              <th
                key={header}
                className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-foreground"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {table.rows.map((row, rowIndex) => (
            <tr
              key={row[0] ?? rowIndex}
              className="transition-colors hover:bg-background-alt/40"
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={`${rowIndex}-${cellIndex}`}
                  className={`px-4 py-3 align-top leading-6 ${
                    cellIndex === 0
                      ? "font-semibold text-foreground whitespace-nowrap sm:whitespace-normal"
                      : "text-foreground-muted"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionCta({ cta }: { cta: DocCtaBlock }) {
  return (
    <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.06] via-secondary/[0.04] to-surface p-6 sm:p-7 shadow-2xs">
      <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground">
        {cta.title}
      </h3>
      <p className="mt-2 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-foreground-muted">
        {cta.description}
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link
          href={cta.primaryHref}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary via-[#f03b05] to-secondary px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md shadow-primary/20 transition-all hover:shadow-lg hover:brightness-105"
        >
          <span>{cta.primaryLabel}</span>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
        {cta.secondaryLabel && cta.secondaryHref && (
          <Link
            href={cta.secondaryHref}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-xs sm:text-sm font-semibold text-foreground transition-colors hover:border-foreground/30 hover:bg-background-alt"
          >
            <span>{cta.secondaryLabel}</span>
          </Link>
        )}
      </div>
    </div>
  );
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

                {section.callout && <SectionCallout callout={section.callout} />}
                {section.bullets && section.bullets.length > 0 && (
                  <SectionBullets bullets={section.bullets} />
                )}
                {section.steps && section.steps.length > 0 && (
                  <SectionSteps steps={section.steps} />
                )}
                {section.table && <SectionTable table={section.table} />}
                {section.code && <DocsCodeBlock snippet={section.code} />}
                {section.cta && <SectionCta cta={section.cta} />}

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
                        {sub.callout && <SectionCallout callout={sub.callout} />}
                        {sub.bullets && sub.bullets.length > 0 && (
                          <SectionBullets bullets={sub.bullets} />
                        )}
                        {sub.steps && sub.steps.length > 0 && (
                          <SectionSteps steps={sub.steps} />
                        )}
                        {sub.table && <SectionTable table={sub.table} />}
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
