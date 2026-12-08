"use client";

import React from "react";
import { List } from "lucide-react";
import { GradientButton } from "@/app/components/utils/GradientButton";
import { ArrowRightIcon } from "@/app/components/utils/Icons";
import type { DocTocItem } from "../types/docs.type";

interface DocsTocProps {
  items: DocTocItem[];
  activeId: string;
  onSelectHeading: (id: string) => void;
  onExplainPage: (trigger: HTMLButtonElement) => void;
  explainDisabled?: boolean;
}

function ReadyRocketIllustration() {
  return (
    <svg
      className="mx-auto mb-3 h-12 w-12"
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="tocRocketBody"
          x1="20"
          y1="44"
          x2="52"
          y2="12"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fc7107" />
          <stop offset="100%" stopColor="#e10a06" />
        </linearGradient>
        <linearGradient
          id="tocRocketFlame"
          x1="12"
          y1="52"
          x2="24"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#facc15" />
          <stop offset="55%" stopColor="#fc7107" />
          <stop offset="100%" stopColor="#e10a06" />
        </linearGradient>
      </defs>

      {/* Exhaust flame */}
      <path
        d="M20.5 36.5C15.5 38.2 12.2 44.5 11.5 52.5C19.5 51.8 25.8 48.5 27.5 43.5L20.5 36.5Z"
        fill="url(#tocRocketFlame)"
      />
      {/* Left & Right fins */}
      <path
        d="M27.5 26L16.5 28.5L23.5 36L31 32.5L27.5 26Z"
        fill="#fc7107"
      />
      <path
        d="M38 36.5L35.5 47.5L28 40.5L31.5 33L38 36.5Z"
        fill="#e10a06"
      />
      {/* Main Rocket Fuselage */}
      <path
        d="M52.5 11.5C43.2 11.8 34.4 16.2 27.6 23L22.5 28.1L35.9 41.5L41 36.4C47.8 29.6 52.2 20.8 52.5 11.5Z"
        fill="url(#tocRocketBody)"
      />
      {/* Window */}
      <circle
        cx="38.5"
        cy="25.5"
        r="4.5"
        fill="#ffffff"
        stroke="#fc7107"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function DocsToc({
  items,
  activeId,
  onSelectHeading,
  onExplainPage,
  explainDisabled = false,
}: DocsTocProps) {
  const scrollToHeading = (id: string) => {
    onSelectHeading(id);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <aside className="hidden xl:block xl:w-[228px] shrink-0 border-l border-border mr-4">
      <div className="sticky top-18 h-[calc(100vh-4.5rem)] overflow-y-auto py-5 pl-6">
        {/* Section Heading */}
        <div className="flex items-center gap-2 text-[13.5px] font-bold text-foreground">
          <List className="h-4 w-4 text-foreground/80" />
          <span>On this page</span>
        </div>

        {/* TOC Navigation Links */}
        <nav aria-label="On this page" className="mt-3 border-l border-border">
          <ul className="space-y-0.5">
            {items.map((item) => {
              const isActive = activeId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => scrollToHeading(item.id)}
                    className={`block w-full border-l-2 -ml-[1px] py-1.5 pl-3 text-left text-[12.5px] transition-colors cursor-pointer ${isActive
                      ? "border-primary font-semibold text-primary"
                      : "border-transparent font-medium text-foreground-muted hover:border-foreground-muted/40 hover:text-foreground"
                      }`}
                  >
                    {item.label}
                  </button>

                  {item.children && item.children.length > 0 && (
                    <ul className="space-y-0.5">
                      {item.children.map((child) => {
                        const childActive = activeId === child.id;
                        return (
                          <li key={child.id}>
                            <button
                              type="button"
                              onClick={() => scrollToHeading(child.id)}
                              className={`block w-full border-l-2 -ml-[1px] py-1 pl-6 text-left text-[12px] transition-colors cursor-pointer ${childActive
                                ? "border-primary font-semibold text-primary"
                                : "border-transparent font-medium text-foreground-muted hover:border-foreground-muted/40 hover:text-foreground"
                                }`}
                            >
                              {child.label}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Ready to build? Promo Card */}
        <div className="mt-6 rounded-2xl border border-primary/15 bg-gradient-to-b from-primary/[0.04] via-secondary/[0.05] to-primary/[0.09] dark:from-primary/10 dark:via-surface dark:to-secondary/10 p-5 text-center shadow-2xs">
          <ReadyRocketIllustration />
          <h4 className="text-sm font-bold text-foreground">Understand this page</h4>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-foreground-muted">
            Ask the SwiftPY assistant for a summary or an explanation.
          </p>
          <GradientButton
            type="button"
            size="sm"
            rounded="full"
            fullWidth
            onClick={(event) => onExplainPage(event.currentTarget)}
            disabled={explainDisabled}
            rightIcon={<ArrowRightIcon className="h-3.5 w-3.5" />}
            className="mt-4 inline-flex py-2 text-xs shadow-md shadow-primary/20"
          >
            Explain this page
          </GradientButton>
        </div>
      </div>
    </aside>
  );
}
