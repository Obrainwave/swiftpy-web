"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { getApiReferenceNavigation } from "../api/api-reference.api";

interface ApiReferenceSidebarProps {
  activeSlug?: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function ApiReferenceSidebar({ activeSlug, mobileOpen, onCloseMobile }: ApiReferenceSidebarProps) {
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const navigation = useQuery({
    queryKey: ["public-api-references", "navigation"],
    queryFn: ({ signal }) => getApiReferenceNavigation(signal),
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-3 pt-5 pb-3">
        <h2 className="text-xs font-bold uppercase tracking-wide text-foreground-muted">API Reference</h2>
        <button type="button" onClick={onCloseMobile} aria-label="Close API reference menu" className="rounded-lg p-1.5 text-foreground-muted hover:bg-background-alt lg:hidden">
          <X className="h-4 w-4" />
        </button>
      </div>
      <nav aria-label="API reference navigation" className="flex-1 overflow-y-auto px-2 pb-5">
        {navigation.isLoading ? (
          <p role="status" className="px-2 py-2 text-xs text-foreground-muted">Loading references...</p>
        ) : navigation.error ? (
          <p role="alert" className="px-2 py-2 text-xs text-foreground-muted">Unable to load API reference navigation.</p>
        ) : !navigation.data?.length ? (
          <p className="px-2 py-2 text-xs text-foreground-muted">No linked API references yet.</p>
        ) : navigation.data.map((group) => {
          const isExpanded = expanded[group.id] ?? group.references.some((reference) => reference.slug === activeSlug);
          return (
            <div key={group.id} className="mb-1">
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => setExpanded((current) => ({ ...current, [group.id]: !isExpanded }))}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-sm font-semibold text-foreground transition-colors hover:bg-background-alt"
              >
                <span className="min-w-0 truncate">{group.title}</span>
                {isExpanded ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
              </button>
              {isExpanded && (
                <ul className="ml-3 border-l border-border pb-1">
                  {group.references.map((reference) => {
                    const active = reference.slug === activeSlug;
                    return (
                      <li key={reference.id}>
                        <Link
                          href={`/api-reference/${encodeURIComponent(reference.slug)}`}
                          onClick={onCloseMobile}
                          aria-current={active ? "page" : undefined}
                          className={`relative block rounded-r-lg py-1.5 pl-4 pr-2 text-[13px] transition-colors ${active ? "bg-primary/10 font-semibold text-primary" : "font-medium text-foreground-muted hover:bg-background-alt hover:text-foreground"}`}
                        >
                          {active && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-primary" />}
                          {reference.name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden shrink-0 border-r border-border lg:block lg:w-[252px] xl:w-[264px]">
        <div className="sticky top-18 h-[calc(100vh-4.5rem)]">{content}</div>
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div aria-hidden="true" onClick={onCloseMobile} className="fixed inset-0 bg-black/50 backdrop-blur-xs" />
          <aside role="dialog" aria-modal="true" aria-label="API reference navigation" className="fixed inset-y-0 left-0 z-10 w-[290px] max-w-[85vw] border-r border-border bg-background px-3 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
