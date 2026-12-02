import React from "react";
import { PuzzleIcon, ZapIcon } from "@/app/components/utils/Icons";
import type { DocFeatureIconName, DocFeatureItem } from "../types/docs.type";

function SolidRocketIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M14.5 3.5c3.4-.6 5.9-.3 6-.2.1.1.4 2.6-.2 6-.7 3.8-2.9 6.7-5.5 8.6l-6.7-6.7c1.9-2.6 4.8-4.8 8.6-5.5l-2.2-2.2z"
        fill="currentColor"
      />
      <path
        d="M12.2 13.8c1.5-1.5 3.8-3.8 5.2-6.7.6-1.3.9-2.5 1-3.3-.8.1-2 .4-3.3 1-2.9 1.4-5.2 3.7-6.7 5.2l3.8 3.8z"
        fill="currentColor"
      />
      <path
        d="M12 15 9 12a22 22 0 0 1 2.2-4.1A13 13 0 0 1 21.8 2.2a13 13 0 0 1-5.7 10.6A22 22 0 0 1 12 15Z"
        fill="currentColor"
      />
      <path
        d="M9 12H4.5s.7-2.6 2.1-3.6c1.4-1 4.4.1 4.4.1L9 12Zm3 3v4.5s2.6-.7 3.6-2.1c1-1.4-.1-4.4-.1-4.4L12 15Z"
        fill="currentColor"
        opacity="0.8"
      />
      <path
        d="M4.5 16.5c-1.4 1.2-2 4.8-2 4.8s3.6-.6 4.8-2a2.1 2.1 0 0 0-2.8-2.8Z"
        fill="#e10a06"
      />
      <circle cx="15.5" cy="8.5" r="1.4" fill="#ffffff" />
    </svg>
  );
}

function SolidShieldCheckIcon({
  className = "w-5 h-5",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 2.2 4.2 5.3A1 1 0 0 0 3.6 6.2V12c0 5.1 3.4 8.5 8 10.1a1.2 1.2 0 0 0 .8 0c4.6-1.6 8-5 8-10.1V6.2a1 1 0 0 0-.6-.9L12 2.2Z"
        fill="currentColor"
      />
      <path
        d="m9.2 12.1 2 2 3.8-4"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const FEATURE_ICONS: Record<
  DocFeatureIconName,
  React.ComponentType<{ className?: string }>
> = {
  zap: ZapIcon,
  rocket: SolidRocketIcon,
  shield: SolidShieldCheckIcon,
  puzzle: PuzzleIcon,
};

interface DocsFeaturesGridProps {
  heading?: string;
  features: DocFeatureItem[];
}

export function DocsFeaturesGrid({
  heading = "Key Features",
  features,
}: DocsFeaturesGridProps) {
  if (features.length === 0) return null;

  return (
    <section className="space-y-4">
      <h3 className="text-xl sm:text-[22px] font-extrabold tracking-tight text-foreground">
        {heading}
      </h3>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {features.map((feature) => {
          const Icon = FEATURE_ICONS[feature.icon];
          return (
            <div
              key={feature.title}
              className="relative overflow-hidden rounded-xl border border-border bg-surface p-4 shadow-2xs transition-colors hover:border-primary/30"
            >
              {/* Soft warm ambient accent matching reference cards */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 -left-6 h-20 w-20 rounded-full bg-gradient-to-br from-secondary/15 to-primary/10 blur-xl"
              />
              <div className="relative z-10">
                <div className="mb-3 inline-flex text-secondary">
                  <Icon className="h-5 w-5" />
                </div>
                <h4 className="text-[13.5px] font-bold leading-snug text-foreground">
                  {feature.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                  {feature.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
