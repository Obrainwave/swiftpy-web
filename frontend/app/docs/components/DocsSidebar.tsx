"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, BookOpen, Rocket, Sparkles, X } from "lucide-react";
import { ArrowRightIcon } from "@/app/components/utils/Icons";
import { getDocGroupIcon } from "@/lib/docs/group-icons";
import type { DocNavGroup, DocVersionOption, StandaloneDocSlug } from "../types/docs.type";
import { VersionSelect } from "./VersionSelect";

interface DocsSidebarProps {
  versions: DocVersionOption[];
  selectedVersionSlug: string;
  onSelectVersion: (slug: string) => void;
  groups: DocNavGroup[];
  isLoading?: boolean;
  activeGroupSlug: string;
  activeDocSlug: string;
  standalonePage?: StandaloneDocSlug;
  expandedGroups: Record<string, boolean>;
  onToggleGroup: (groupSlug: string) => void;
  onSelectDoc: (groupSlug: string, docSlug: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function SidebarContent({
  versions,
  selectedVersionSlug,
  onSelectVersion,
  groups,
  isLoading = false,
  activeGroupSlug,
  activeDocSlug,
  standalonePage,
  expandedGroups,
  onToggleGroup,
  onSelectDoc,
  showCloseButton = false,
  onCloseMobile,
}: Omit<DocsSidebarProps, "mobileOpen"> & { showCloseButton?: boolean }) {
  return (
    <div className="flex h-full flex-col">
      {/* Sidebar Top Title & Version Selector */}
      {/* <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5 lg:pr-4">
        <span className="text-[13px] font-bold tracking-tight text-foreground">
          SwiftPY Documentation
        </span>
        <div className="flex items-center gap-1.5">
          <VersionSelect
            versions={versions}
            selectedSlug={selectedVersionSlug}
            onSelect={onSelectVersion}
          />
          {showCloseButton && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close documentation menu"
              className="rounded-lg p-1.5 text-foreground-muted hover:bg-background-alt hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div> */}

      {/* Scrollable Navigation Tree */}
      <nav
        aria-label="Documentation navigation"
        className="flex-1 overflow-y-auto py-3 px-2"
      >
        <div className="mb-2 space-y-1 border-b border-border/60 pb-2">
          {([
            { slug: "meet-swiftpy", title: "Meet SwiftPY", icon: BookOpen },
            { slug: "quick-start", title: "Quick Start", icon: Rocket },
          ] as const).map(({ slug, title, icon: Icon }) => {
            const isActive = standalonePage === slug;
            return (
              <Link
                key={slug}
                href={`/docs/${slug}`}
                onClick={onCloseMobile}
                aria-current={isActive ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] font-semibold transition-colors ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-foreground hover:bg-background-alt/70"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : "text-foreground/75"}`} aria-hidden="true" />
                <span>{title}</span>
              </Link>
            );
          })}
        </div>
        {isLoading && groups.length === 0 ? (
          <div className="space-y-3 px-2 py-1" aria-busy="true">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2">
                <div className="h-5 w-3/4 animate-pulse rounded-md bg-background-alt" />
                <div className="ml-6 space-y-1.5">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-background-alt/70" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-background-alt/70" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1">
            {groups.map((group, index) => {
              const Icon = getDocGroupIcon(group.icon);
              const isExpanded =
                expandedGroups[group.slug] ?? Boolean(group.defaultExpanded);
              const hasDivider =
                index > 0 &&
                (index <= 3 || Boolean(groups[index - 1]?.defaultExpanded));

              return (
                <div
                  key={group.slug}
                  className={
                    hasDivider
                      ? "mt-2 border-t border-border/60 pt-2"
                      : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() => onToggleGroup(group.slug)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[13.5px] font-semibold text-foreground transition-colors hover:bg-background-alt/70 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0 text-foreground/75" />
                      <span className="truncate">{group.name}</span>
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0 text-foreground-muted" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-foreground-muted" />
                    )}
                  </button>

                  {isExpanded && (
                    <ul className="mt-1 space-y-0.5 pb-1">
                      {group.items.length > 0 ? (
                        group.items.map((item) => {
                          const isActive =
                            activeGroupSlug === group.slug &&
                            activeDocSlug === item.slug;

                          return (
                            <li key={item.slug}>
                              <Link
                                href={`/docs/${encodeURIComponent(group.slug)}/${encodeURIComponent(item.slug)}`}
                                onClick={() =>
                                  onSelectDoc(group.slug, item.slug)
                                }
                                aria-current={isActive ? "page" : undefined}
                                className={`relative flex w-full items-center rounded-r-lg py-1.5 pl-8 pr-3 text-left text-[13px] transition-colors ${isActive
                                    ? "bg-gradient-to-r from-primary/[0.12] via-secondary/[0.06] to-transparent font-semibold text-primary"
                                    : "font-medium text-foreground-muted hover:bg-background-alt/60 hover:text-foreground"
                                  }`}
                              >
                                {isActive && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute left-0 top-0.5 bottom-0.5 w-[3px] rounded-full bg-gradient-to-b from-primary to-secondary"
                                  />
                                )}
                                <span className="truncate">{item.title}</span>
                              </Link>
                            </li>
                          );
                        })
                      ) : (
                        <li className="py-1 pl-8 pr-3 text-xs italic text-foreground-muted/70">
                          No pages yet
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </nav>

      {/* Bottom Need Help Card */}
      <div className="mt-auto shrink-0 pt-3 pb-4 lg:pr-4">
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
  );
}

export function DocsSidebar(props: DocsSidebarProps) {
  const { mobileOpen, onCloseMobile } = props;

  useEffect(() => {
    if (!mobileOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleEscape);
    };
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block lg:w-[252px] xl:w-[264px] shrink-0 border-r border-border">
        <div className="sticky top-18 h-[calc(100vh-4.5rem)]">
          <SidebarContent {...props} />
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Documentation navigation"
            className="fixed inset-y-0 left-0 z-10 w-[290px] max-w-[85vw] border-r border-border bg-background px-3 shadow-2xl"
          >
            <SidebarContent {...props} showCloseButton />
          </aside>
        </div>
      )}
    </>
  );
}
