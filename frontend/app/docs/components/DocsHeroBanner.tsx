"use client";

import React, { useState } from "react";
import { BookOpen, Code, FileCode, Play } from "lucide-react";
import { Button } from "@/app/components/utils/Button";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { isSafeUrl } from "@/lib/editor/sanitize";
import type { DocPageData } from "../types/docs.type";

interface DocsHeroBannerProps {
  doc: DocPageData;
  onViewExample: () => void;
  showActions?: boolean;
}

export function DocsHeroBanner({ doc, onViewExample, showActions = true }: DocsHeroBannerProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const heroImage = doc.heroImage ?? null;
  const showHeroImage = Boolean(heroImage && failedImageUrl !== heroImage);
  const safeExampleLink =
    doc.exampleLink && isSafeUrl(doc.exampleLink) ? doc.exampleLink : null;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/80 bg-surface p-6 sm:p-8 shadow-2xs">
      {/* Diagonal Warm Geometric Speed Ribbons matching SwiftPY brand aesthetic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <svg
          className="h-full w-full"
          viewBox="0 0 900 320"
          preserveAspectRatio="xMaxYMid slice"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              id="docsHeroWash1"
              x1="420"
              y1="280"
              x2="900"
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#fc7107" stopOpacity="0" />
              <stop offset="55%" stopColor="#fc7107" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#e10a06" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient
              id="docsHeroWash2"
              x1="540"
              y1="320"
              x2="920"
              y2="40"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#fc7107" stopOpacity="0" />
              <stop offset="60%" stopColor="#fc7107" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#fc7107" stopOpacity="0.22" />
            </linearGradient>
          </defs>

          <polygon points="340,320 670,0 900,0 900,320" fill="url(#docsHeroWash1)" />
          <polygon points="480,320 790,0 900,0 900,190" fill="url(#docsHeroWash2)" />
          <polygon
            points="600,320 900,45 900,145 720,320"
            fill="#fc7107"
            fillOpacity="0.06"
          />
        </svg>
      </div>

      {/* Hero Foreground Content */}
      <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        {/* Left: Badge, Title, Description, CTAs */}
        <div className="max-w-lg space-y-3.5">
          <span className="inline-flex items-center rounded-full bg-primary/10 dark:bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
            {doc.heroBadge}
          </span>

          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-foreground leading-[1.1]">
            {doc.heroTitle}
          </h1>

          <p className="text-sm sm:text-[15px] text-foreground-muted leading-relaxed">
            {doc.heroDescription}
          </p>

          {showActions && <div className="flex flex-wrap items-center gap-3 pt-1.5">
            {safeExampleLink ? (
              <a
                href={safeExampleLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-row items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary via-[#f03b05] to-secondary px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md shadow-primary/20 transition-all duration-200 hover:shadow-lg hover:brightness-105"
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white text-primary">
                  <Code className="h-2.5 w-2.5" />
                </span>
                <span>View Example</span>
              </a>
            ) : null}

            <Button
              variant="outline"
              size="sm"
              href="/api-reference"
              leftIcon={<BookOpen className="h-4 w-4 text-foreground/80" />}
              className="px-5 py-2.5 text-xs sm:text-sm border-foreground/25 hover:border-foreground/40"
            >
              API Reference
            </Button>
          </div>}
        </div>

        {/* Right: Group Image from Database (doc_groups.image) */}
        {showHeroImage && heroImage && (
          <div className="relative hidden sm:flex items-center justify-center shrink-0">
            <div className="relative h-[164px] w-[236px] lg:h-[184px] lg:w-[264px] overflow-hidden rounded-2xl border border-border/80 bg-surface/90 p-2 shadow-[0_18px_38px_-14px_rgba(13,19,44,0.18)] dark:shadow-[0_18px_38px_-14px_rgba(0,0,0,0.65)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroImage}
                alt={`${doc.heroTitle} illustration`}
                onError={() => setFailedImageUrl(heroImage)}
                className="h-full w-full rounded-xl object-contain"
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
