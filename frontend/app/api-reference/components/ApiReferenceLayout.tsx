"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { ApiReferenceSidebar } from "./ApiReferenceSidebar";

interface ApiReferenceLayoutProps {
  children: ReactNode;
  activeSlug?: string;
  tocItems: { id: string; label: string; depth?: number }[];
}

export function ApiReferenceLayout({ children, activeSlug, tocItems }: ApiReferenceLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const [activeTocId, setActiveTocId] = useState(tocItems[0]?.id ?? "");
  const selectedTocId = tocItems.some((item) => item.id === activeTocId)
    ? activeTocId
    : tocItems[0]?.id ?? "";

  useEffect(() => {
    const elements = tocItems
      .map((item) => document.getElementById(item.id))
      .filter((element): element is HTMLElement => Boolean(element));
    if (elements.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveTocId(visible[0].target.id);
      },
      { rootMargin: "-96px 0px -65% 0px", threshold: 0 }
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [tocItems]);

  return (
    <div className="w-full min-w-0 flex-1 bg-background text-foreground transition-colors">
      <div className="mx-auto w-full min-w-0 max-w-8xl">
        <div className="flex items-center border-b border-border px-3 py-2.5 lg:hidden">
          <button type="button" onClick={() => setMobileOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-background-alt">
            <Menu className="h-4 w-4 text-primary" />
            <span>API reference menu</span>
          </button>
        </div>
        <div className="flex w-full min-w-0">
          <ApiReferenceSidebar key={activeSlug ?? ""} activeSlug={activeSlug} mobileOpen={mobileOpen} onCloseMobile={closeMobile} />
          <main className="min-w-0 w-full flex-1 px-3 py-5 sm:px-5 lg:px-8 xl:px-10">{children}</main>
          <aside className="hidden w-[228px] shrink-0 border-l border-border xl:block">
            <div className="sticky top-18 h-[calc(100vh-4.5rem)] overflow-y-auto py-5 pl-6 pr-3">
              <h2 className="text-[13.5px] font-bold text-foreground">On this page</h2>
              <nav aria-label="On this page" className="mt-3 border-l border-border">
                <ul className="space-y-0.5">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTocId(item.id);
                          document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className={`-ml-px block w-full border-l-2 py-1.5 text-left text-[12.5px] transition-colors ${item.depth ? "pl-6" : "pl-3"} ${selectedTocId === item.id ? "border-primary font-semibold text-primary" : "border-transparent font-medium text-foreground-muted hover:border-foreground-muted/40 hover:text-foreground"}`}
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
