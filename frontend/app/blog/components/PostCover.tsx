import { Braces, Database, Gauge, Layers3, Route, TestTube2 } from "lucide-react";
import type { CoverStyle } from "../data/posts";

const covers = {
  routing: { icon: Route, label: "API DESIGN", colors: "from-primary to-secondary" },
  architecture: { icon: Layers3, label: "ARCHITECTURE", colors: "from-secondary to-primary" },
  database: { icon: Database, label: "DATA & MODELS", colors: "from-accent to-secondary" },
  testing: { icon: TestTube2, label: "DEVELOPER TOOLS", colors: "from-primary to-accent" },
  performance: { icon: Gauge, label: "BUILD & SHIP", colors: "from-secondary to-accent" },
} satisfies Record<CoverStyle, { icon: typeof Route; label: string; colors: string }>;

export default function PostCover({
  style,
  featured = false,
  compact = false,
}: {
  style: CoverStyle;
  featured?: boolean;
  compact?: boolean;
}) {
  const { icon: Icon, label, colors } = covers[style];

  return (
    <div
      aria-hidden="true"
      className={`relative isolate flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br ${colors}`}
    >
      <div className="absolute -right-8 -top-20 h-56 w-56 rounded-full border border-white/20" />
      <div className="absolute -bottom-24 -left-10 h-56 w-56 rounded-full bg-white/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
      <div
        className={`relative w-[70%] rotate-[-6deg] rounded-lg border border-white/25 bg-background/95 shadow-xl ${
          featured ? "max-w-sm p-5 sm:p-8" : "max-w-40 p-3"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div className="flex gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            <span className="h-1.5 w-1.5 rounded-full bg-secondary" />
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          </div>
          <Braces className={featured ? "h-5 w-5 text-primary" : "h-3 w-3 text-primary"} />
        </div>
        <div className={`flex items-center ${featured ? "gap-5 pt-6" : "gap-2 pt-3"}`}>
          <span
            className={`flex shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ${
              featured ? "h-16 w-16 sm:h-20 sm:w-20" : "h-9 w-9"
            }`}
          >
            <Icon className={featured ? "h-8 w-8 sm:h-10 sm:w-10" : "h-5 w-5"} />
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-1.5 w-3/4 rounded-full bg-foreground/80" />
            <div className="h-1.5 w-full rounded-full bg-foreground/15" />
            <div className="h-1.5 w-2/3 rounded-full bg-foreground/15" />
          </div>
        </div>
        {featured && (
          <div className="mt-6 grid grid-cols-3 gap-2">
            <div className="h-12 rounded-md bg-primary/15 sm:h-16" />
            <div className="h-12 rounded-md bg-secondary/15 sm:h-16" />
            <div className="h-12 rounded-md bg-accent/15 sm:h-16" />
          </div>
        )}
      </div>
      {!compact && (
        <span className="absolute bottom-3 left-4 text-[9px] font-bold tracking-[0.18em] text-white/85 sm:bottom-4 sm:left-5">
          SWIFTPY / {label}
        </span>
      )}
    </div>
  );
}
