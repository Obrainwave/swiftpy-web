"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, List } from "lucide-react";
import { ArrowRightIcon } from "@/app/components/utils/Icons";
import type { DocTocItem } from "../types/docs.type";

interface DocsTocProps {
  items: DocTocItem[];
  activeId: string;
  onSelectHeading: (id: string) => void;
}

export function DocsToc({
  items,
  activeId,
  onSelectHeading,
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
      <div className="sticky top-18 flex h-[calc(100vh-4.5rem)] flex-col pl-6">
        <div className="min-h-0 flex-1 overflow-y-auto pt-5 pb-3">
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
        </div>

        {/* Bottom Need Help Card */}
        <div className="mt-auto shrink-0 pt-3 pb-4">
          <div className="rounded-2xl border border-border bg-surface p-3.5 shadow-2xs">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-secondary text-white shadow-xs">
                <BookOpen className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground">Need Help?</p>
                <p className="mt-0.5 text-[11px] leading-snug text-foreground-muted">
                  Join our community for support and discussions.
                </p>
                <Link
                  href="/community"
                  className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-primary transition-colors hover:text-secondary"
                >
                  <span>Join Community</span>
                  <ArrowRightIcon className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
