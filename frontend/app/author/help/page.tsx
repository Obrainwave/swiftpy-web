import Link from "next/link";
import { BookOpen, CalendarClock, PenLine, Sparkles, Tag } from "lucide-react";
import { DocsPanel } from "../components/AuthorUi";

export const instant = false;

const TIPS = [
  {
    icon: PenLine,
    title: "Craft scannable technical guides",
    body: "Open with the engineering problem, use short subsections with H2 headings, and include tested Python code examples with language tags for crisp syntax highlighting.",
  },
  {
    icon: Tag,
    title: "Use precise categories and up to 5 tags",
    body: "Pick the most specific category for your post and add concise topic tags so readers discover your writing in search and homepage highlights.",
  },
  {
    icon: CalendarClock,
    title: "Schedule releases ahead of time",
    body: "Set post status to Scheduled with a future date and time to prepare release posts and weekly engineering updates without manual publishing.",
  },
  {
    icon: Sparkles,
    title: "Keep your public author profile complete",
    body: "A clear specialty line, short bio, square avatar, and active GitHub/LinkedIn/website links build trust across every article you publish.",
  },
];

export default function AuthorHelpPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Author Guide
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          Help &amp; Support
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Practical tips for growing your readership and publishing high-impact
          articles on SwiftPY.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {TIPS.map((tip) => {
          const Icon = tip.icon;
          return (
            <DocsPanel key={tip.title}>
              <div className="space-y-2.5 p-5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-base font-bold text-foreground">
                  {tip.title}
                </h2>
                <p className="text-sm leading-relaxed text-foreground-muted">
                  {tip.body}
                </p>
              </div>
            </DocsPanel>
          );
        })}
      </div>

      <DocsPanel>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Ready to write your next post?
              </h2>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Open the rich Markdown editor or inspect live examples on the
                public blog.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/blog"
              className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-background-alt"
            >
              View Public Blog
            </Link>
            <Link
              href="/author/posts/create"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary/90"
            >
              Write New Post
            </Link>
          </div>
        </div>
      </DocsPanel>
    </div>
  );
}
