import type { ComponentType } from "react";
import {
  ArrowDownUp,
  BookOpen,
  Box,
  CirclePlay,
  Code2,
  Compass,
  Cpu,
  Database,
  FileText,
  Folder,
  Globe,
  GraduationCap,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Network,
  Rocket,
  Server,
  Settings,
  Shield,
  ShieldLock,
  SlidersHorizontal,
  Sparkle,
  Sparkles,
  Star,
  Terminal,
  WandSparkles,
  Workflow,
  Zap,
} from "lucide-react";

export type DocGroupIconComponent = ComponentType<{ className?: string }>;

export interface DocGroupIconOption {
  key: string;
  label: string;
  icon: DocGroupIconComponent;
}

export const DOC_GROUP_ICON_OPTIONS: DocGroupIconOption[] = [
  { key: "rocket", label: "Getting Started", icon: Rocket },
  { key: "box", label: "Core / Package", icon: Box },
  { key: "network", label: "Routing", icon: Network },
  { key: "database", label: "Database", icon: Database },
  { key: "settings", label: "ORM / Config", icon: Settings },
  { key: "arrow-down-up", label: "Migrations", icon: ArrowDownUp },
  { key: "zap", label: "Events", icon: Zap },
  { key: "workflow", label: "Queues", icon: Workflow },
  { key: "layers", label: "Caching", icon: Layers },
  { key: "folder", label: "Filesystem", icon: Folder },
  { key: "mail", label: "Mail", icon: Mail },
  { key: "book-open", label: "Guide", icon: BookOpen },
  { key: "shield", label: "Security", icon: Shield },
  { key: "terminal", label: "CLI", icon: Terminal },
  { key: "code", label: "API / Code", icon: Code2 },
  { key: "server", label: "Server", icon: Server },
  { key: "globe", label: "HTTP / Web", icon: Globe },
  { key: "key", label: "Auth", icon: KeyRound },
  { key: "cpu", label: "Runtime", icon: Cpu },
  { key: "file-text", label: "Reference", icon: FileText },
  { key: "sparkles", label: "Templates", icon: Sparkles },
  { key: "sparkle", label: "AI", icon: Sparkle },
  { key: "wandsparkle", label: "GenAI", icon: WandSparkles },
  { key: "circlePlay", label: "Start", icon: CirclePlay },
  { key: "compass", label: "Direction", icon: Compass },
  { key: "graduation-cap ", label: "Beyond", icon: GraduationCap },
  { key: "sliders-horizontal ", label: "Steps", icon: SlidersHorizontal },
  { key: "shield-lock ", label: "Security2", icon: ShieldLock },
  { key: "lock ", label: "Lock Up", icon: Lock },
  { key: "star ", label: "Star", icon: Star },
];

export const DOC_GROUP_ICON_MAP: Record<string, DocGroupIconComponent> = {
  ...Object.fromEntries(
    DOC_GROUP_ICON_OPTIONS.map((option) => [option.key, option.icon]),
  ),
  // Backwards-compatible aliases
  route: Network,
  orm: Settings,
  migrations: ArrowDownUp,
  events: Zap,
  queues: Workflow,
  caching: Layers,
  filesystem: Folder,
};

export function getDocGroupIcon(
  iconName?: string | null,
): DocGroupIconComponent {
  if (!iconName) return BookOpen;
  const normalized = iconName.trim().toLowerCase();
  return DOC_GROUP_ICON_MAP[normalized] ?? BookOpen;
}

export function resolvePublicStorageUrl(path?: string | null): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (!trimmed) return null;

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }

  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8888/v1"
  ).replace(/\/+$/, "");

  if (trimmed.startsWith("/api/storage/")) {
    return `${apiBase}${trimmed}`;
  }

  if (trimmed.startsWith("/")) {
    return trimmed;
  }

  const withoutUploads = trimmed.startsWith("uploads/")
    ? trimmed.slice("uploads/".length)
    : trimmed.replace(/^\/+/, "");

  return `${apiBase}/api/storage/${withoutUploads}`;
}

export const resolveDocGroupImageUrl = resolvePublicStorageUrl;
