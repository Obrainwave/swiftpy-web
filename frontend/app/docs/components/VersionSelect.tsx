"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { DocVersionOption } from "../types/docs.type";

interface VersionSelectProps {
  versions: DocVersionOption[];
  selectedSlug: string;
  onSelect: (slug: string) => void;
  ariaLabel?: string;
}

export function VersionSelect({
  versions,
  selectedSlug,
  onSelect,
  ariaLabel = "Select documentation version",
}: VersionSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const current =
    versions.find((version) => version.slug === selectedSlug) ?? versions[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-foreground/25 hover:bg-background-alt/70 cursor-pointer"
      >
        <span>{current.version}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-foreground-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 z-30 mt-1.5 min-w-[132px] rounded-xl border border-border bg-surface p-1 shadow-lg"
        >
          {versions.map((version) => {
            const isSelected = version.slug === current.slug;
            return (
              <li key={version.id} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(version.slug);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-primary/10 font-semibold text-primary"
                      : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
                  }`}
                >
                  <span>{version.version}</span>
                  <span className="flex items-center gap-1">
                    {version.label && (
                      <span className="text-[10px] opacity-75">
                        {version.label}
                      </span>
                    )}
                    {isSelected && <Check className="h-3 w-3 text-primary" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
