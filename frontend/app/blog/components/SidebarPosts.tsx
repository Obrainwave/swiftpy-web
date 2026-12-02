"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import type { BlogPost } from "../data/posts";
import BlogImage from "./BlogImage";

type Tab = "popular" | "recent";
const tabs: Tab[] = ["popular", "recent"];

export default function SidebarPosts({
  popular,
  recent,
}: {
  popular: BlogPost[];
  recent: BlogPost[];
}) {
  const [active, setActive] = useState<Tab>("popular");
  const id = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % tabs.length;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + tabs.length) % tabs.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = tabs.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setActive(tabs[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section aria-label="Popular and recent posts">
      <div role="tablist" aria-label="Post lists" className="flex border-b border-border">
        {tabs.map((tab, index) => (
          <button
            key={tab}
            ref={(element) => { tabRefs.current[index] = element; }}
            id={`${id}-${tab}-tab`}
            type="button"
            role="tab"
            aria-selected={active === tab}
            aria-controls={`${id}-${tab}-panel`}
            tabIndex={active === tab ? 0 : -1}
            onClick={() => setActive(tab)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`rounded-t-md px-4 py-2 text-xs font-bold uppercase tracking-wide transition-colors ${
              active === tab
                ? "bg-primary text-white"
                : "text-foreground-muted hover:bg-background-alt hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab}
          id={`${id}-${tab}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-${tab}-tab`}
          hidden={active !== tab}
          className="pt-4"
        >
          <div className="space-y-4">
            {(tab === "popular" ? popular : recent).length === 0 && (
              <p className="text-xs text-foreground-muted">
                {tab === "popular" ? "Popularity data is not available yet." : "No recent posts available."}
              </p>
            )}
            {(tab === "popular" ? popular : recent).map((item) => (
              <Link key={item.slug} href={`/blog/${encodeURIComponent(item.slug)}`} className="group flex items-start gap-3">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-md border border-border">
                  <BlogImage src={item.thumbnail} alt="" style={item.coverStyle} compact />
                </div>
                <div className="min-w-0">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-primary">
                    {item.title}
                  </p>
                  {item.readingTime && <p className="mt-1 text-xs text-foreground-muted">{item.readingTime}</p>}
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
