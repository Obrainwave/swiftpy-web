"use client";

import React, { useState } from "react";
import { BookOpen, Code, FileCode, Play } from "lucide-react";
import { Button } from "@/app/components/utils/Button";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { isSafeUrl } from "@/lib/editor/sanitize";
import type { DocPageData } from "../types/docs.type";
import { formatBoldText } from "@/lib/formatBoldText";

interface DocsHeroBannerProps {
  doc: DocPageData;
  onViewExample: () => void;
  showActions?: boolean;
}

const RESTING_TILT = { rx: 5, ry: -11, rz: 1, gx: 28, gy: 22 };

export function DocsHeroBanner({ doc, onViewExample, showActions = true }: DocsHeroBannerProps) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [tilt, setTilt] = useState(RESTING_TILT);
  const heroImage = doc.heroImage ?? null;
  const showHeroImage = Boolean(heroImage && failedImageUrl !== heroImage);
  const safeExampleLink =
    doc.exampleLink && isSafeUrl(doc.exampleLink) ? doc.exampleLink : null;

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    setIsHovered(true);
    setTilt({
      rx: Number(((0.5 - py) * 18).toFixed(2)),
      ry: Number(((px - 0.5) * 22).toFixed(2)),
      rz: 0,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt(RESTING_TILT);
  };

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
            {formatBoldText(doc.heroDescription)}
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
          <div
            data-testid="docs-hero-3d-stage"
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative hidden sm:flex items-center justify-center shrink-0 py-2 pr-2"
            style={{ perspective: "1000px" }}
          >
            {/* Ambient brand aura + ground contact shadow for 3D elevation */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-primary/25 via-secondary/20 to-amber-400/10 blur-2xl opacity-80 dark:opacity-70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2 inset-x-5 h-7 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(13,19,44,0.34)_0%,transparent_72%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.78)_0%,transparent_72%)] blur-md"
            />

            {/* Tilted 3D Card Stage */}
            <div
              data-testid="docs-hero-3d-card"
              className={`relative h-[164px] w-[236px] lg:h-[184px] lg:w-[264px] will-change-transform ${
                isHovered
                  ? "transition-transform duration-150 ease-out"
                  : "transition-transform duration-500 ease-out"
              }`}
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotateZ(${tilt.rz}deg) scale(${isHovered ? 1.03 : 1})`,
              }}
            >
              {/* Recessed 3D backing slab for physical thickness */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl border border-primary/20 dark:border-secondary/25 bg-gradient-to-br from-primary/15 via-secondary/15 to-surface/80 dark:from-primary/20 dark:via-secondary/15 dark:to-surface/70 shadow-lg"
                style={{ transform: "translate3d(8px, 8px, -16px)" }}
              />

              {/* Main beveled 3D frame */}
              <div
                className="relative h-full w-full rounded-2xl border border-white/80 dark:border-white/15 border-b-2 border-b-black/15 dark:border-b-black/60 bg-gradient-to-br from-surface via-surface to-background-alt/90 p-2 ring-1 ring-black/5 dark:ring-white/10 shadow-[0_24px_48px_-14px_rgba(13,19,44,0.28),0_8px_18px_-8px_rgba(225,10,6,0.16)] dark:shadow-[0_26px_52px_-12px_rgba(0,0,0,0.82),0_10px_22px_-10px_rgba(252,113,7,0.22)]"
                style={{ transformStyle: "preserve-3d" }}
              >
                {/* Lifted illustration layer for subtle 3D parallax */}
                <div
                  className="h-full w-full overflow-hidden rounded-xl"
                  style={{ transform: "translateZ(18px)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroImage}
                    alt={`${doc.heroTitle} illustration`}
                    onError={() => setFailedImageUrl(heroImage)}
                    className="h-full w-full rounded-xl object-contain drop-shadow-[0_10px_18px_rgba(13,19,44,0.18)]"
                  />
                </div>

                {/* Specular glass sheen tracking pointer */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
                  style={{
                    transform: "translateZ(26px)",
                    opacity: isHovered ? 0.9 : 0.45,
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 38%, transparent 68%)`,
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
