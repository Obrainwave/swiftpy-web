import { markdownToHtml } from "@/lib/editor/markdown";
import { resolveDocGroupImageUrl } from "@/lib/docs/group-icons";
import type {
  DocNavGroup,
  DocPageData,
  DocTocItem,
  DocVersionOption,
  PublicDocGroupDto,
  PublicDocItemDto,
  PublicDocVersionDto,
} from "../types/docs.type";

export const DOC_VERSIONS: DocVersionOption[] = [
  { id: 1, version: "v1.0.0", slug: "v1.0.0", label: "Latest" },
  { id: 2, version: "v0.9.0", slug: "v0.9.0", label: "Legacy" },
];

export const DOC_NAV_GROUPS: DocNavGroup[] = [
  {
    name: "Getting Started",
    slug: "getting-started",
    icon: "rocket",
    defaultExpanded: true,
    items: [
      { title: "Introduction", slug: "introduction" },
      { title: "Installation", slug: "installation" },
      { title: "Requirements", slug: "requirements" },
      { title: "Quick Start", slug: "quick-start" },
    ],
  },
  {
    name: "Core Concepts",
    slug: "core-concepts",
    icon: "box",
    defaultExpanded: true,
    items: [
      { title: "Application", slug: "application" },
      { title: "Configuration", slug: "configuration" },
      { title: "Environment", slug: "environment" },
      { title: "Dependency Injection", slug: "dependency-injection" },
    ],
  },
  {
    name: "Routing",
    slug: "routing",
    icon: "network",
    defaultExpanded: true,
    items: [
      { title: "Introduction", slug: "introduction" },
      { title: "Route Parameters", slug: "route-parameters" },
      { title: "Middleware", slug: "middleware" },
      { title: "Route Groups", slug: "route-groups" },
    ],
  },
  {
    name: "Database",
    slug: "database",
    icon: "database",
    defaultExpanded: false,
    items: [
      { title: "Connection Setup", slug: "connection-setup" },
      { title: "Query Builder", slug: "query-builder" },
      { title: "Transactions", slug: "transactions" },
    ],
  },
  {
    name: "ORM",
    slug: "orm",
    icon: "settings",
    defaultExpanded: false,
    items: [
      { title: "Models", slug: "models" },
      { title: "Relationships", slug: "relationships" },
      { title: "Eager Loading", slug: "eager-loading" },
    ],
  },
  {
    name: "Migrations",
    slug: "migrations",
    icon: "arrow-down-up",
    defaultExpanded: false,
    items: [
      { title: "Creating Migrations", slug: "creating-migrations" },
      { title: "Running & Rollbacks", slug: "running-rollbacks" },
    ],
  },
  {
    name: "Events",
    slug: "events",
    icon: "zap",
    defaultExpanded: false,
    items: [
      { title: "Dispatching Events", slug: "dispatching-events" },
      { title: "Listeners", slug: "listeners" },
    ],
  },
  {
    name: "Queues",
    slug: "queues",
    icon: "workflow",
    defaultExpanded: false,
    items: [
      { title: "Background Jobs", slug: "background-jobs" },
      { title: "Workers", slug: "workers" },
    ],
  },
  {
    name: "Caching",
    slug: "caching",
    icon: "layers",
    defaultExpanded: false,
    items: [
      { title: "Cache Drivers", slug: "cache-drivers" },
      { title: "Cache Tags", slug: "cache-tags" },
    ],
  },
  {
    name: "Filesystem",
    slug: "filesystem",
    icon: "folder",
    defaultExpanded: false,
    items: [
      { title: "Storage Disks", slug: "storage-disks" },
      { title: "File Uploads", slug: "file-uploads" },
    ],
  },
  {
    name: "Mail",
    slug: "mail",
    icon: "mail",
    defaultExpanded: false,
    items: [
      { title: "Sending Mail", slug: "sending-mail" },
      { title: "Templates", slug: "templates" },
    ],
  },
];

const ROUTING_INTRO_PAGE: DocPageData = {
  id: "routing:introduction",
  slug: "introduction",
  groupSlug: "routing",
  groupName: "Routing",
  title: "Introduction",
  heroBadge: "Routing",
  heroTitle: "Routing",
  heroDescription:
    "Introduction to routing in SwiftPY applications. Learn how to define routes, handle requests and organize your application endpoints.",
  heroImage: null,
  introHeading: "Introduction",
  introBody:
    "SwiftPY provides a declarative routing system for defining HTTP endpoints and organizing your application routes. The router is simple to use, highly performant, and supports modern features like middleware, route groups and parameter constraints.",
  codeSnippet: {
    language: "python",
    label: "Python",
    code: `from swiftpy import Application

app = Application()

@app.get("/")
async def home(request):
    return {"message": "Hello, SwiftPY!"}`,
  },
  featuresHeading: "Key Features",
  features: [
    {
      icon: "zap",
      title: "Simple & Intuitive",
      description: "Define routes with a clean and expressive API.",
    },
    {
      icon: "rocket",
      title: "Flexible Routing",
      description: "Support for parameters, groups and middleware.",
    },
    {
      icon: "shield",
      title: "High Performance",
      description: "Built for speed and scalability.",
    },
    {
      icon: "puzzle",
      title: "Extensible",
      description: "Customize routing to match your needs.",
    },
  ],
  sections: [
    {
      id: "route-parameters",
      title: "Route Parameters",
      description:
        "Capture dynamic segments directly from incoming request URLs and inject typed values straight into your async route handlers with automatic validation.",
      children: [
        {
          id: "path-parameters",
          title: "Path Parameters",
          description:
            "Declare dynamic path segments using curly braces inside your route decorator. SwiftPY automatically parses and converts type-annotated parameters.",
          code: {
            language: "python",
            label: "Python",
            code: `@app.get("/users/{user_id}")
async def show_user(request, user_id: int):
    return {"user_id": user_id, "status": "active"}`,
          },
        },
        {
          id: "query-parameters",
          title: "Query Parameters",
          description:
            "Access optional and default-valued URL query parameters directly from the request context or typed handler parameters.",
          code: {
            language: "python",
            label: "Python",
            code: `@app.get("/posts")
async def list_posts(request):
    page = int(request.query.get("page", 1))
    limit = int(request.query.get("limit", 20))
    return {"page": page, "limit": limit}`,
          },
        },
      ],
    },
    {
      id: "http-methods",
      title: "HTTP Methods",
      description:
        "Register handlers for every standard HTTP verb using concise, expressive decorators on your Application or Router instances.",
      code: {
        language: "python",
        label: "Python",
        code: `@app.get("/items")
async def index(request): ...

@app.post("/items")
async def store(request): ...

@app.put("/items/{item_id}")
async def update(request, item_id: int): ...

@app.delete("/items/{item_id}")
async def destroy(request, item_id: int): ...`,
      },
    },
    {
      id: "route-groups",
      title: "Route Groups",
      description:
        "Share URL prefixes, versioning namespaces, and middleware stacks across related endpoints using RouteGroup.",
      code: {
        language: "python",
        label: "Python",
        code: `from swiftpy.http.router import RouteGroup, Router

router = Router(prefix="/v1/api")

@router.group("/auth")
def register_auth_routes(group: RouteGroup) -> None:
    @group.post("/login")
    async def login(request):
        return {"status": "authenticated"}`,
      },
    },
    {
      id: "middleware",
      title: "Middleware",
      description:
        "Attach request/response interceptors globally, at the router level, or on individual endpoints for authentication, rate limiting, and logging.",
      code: {
        language: "python",
        label: "Python",
        code: `from swiftpy.auth import JWTGuard
from swiftpy.http.router import Router

admin_router = Router(prefix="/v1/admin", middleware=[JWTGuard])

@admin_router.get("/metrics")
async def metrics(request):
    return {"uptime": "99.98%"}`,
      },
    },
    {
      id: "next-steps",
      title: "Next Steps",
      description:
        "Continue exploring SwiftPY's routing capabilities with Route Parameters, Middleware pipelines, and modular Route Groups, or jump straight into the API Reference.",
    },
  ],
  toc: [
    { id: "introduction", label: "Introduction" },
    {
      id: "route-parameters",
      label: "Route Parameters",
      children: [
        { id: "path-parameters", label: "Path Parameters" },
        { id: "query-parameters", label: "Query Parameters" },
      ],
    },
    { id: "http-methods", label: "HTTP Methods" },
    { id: "route-groups", label: "Route Groups" },
    { id: "middleware", label: "Middleware" },
    { id: "next-steps", label: "Next Steps" },
  ],
  exampleAnchorId: "introduction",
};

function buildFallbackPage(
  groupSlug: string,
  groupName: string,
  docSlug: string,
  docTitle: string
): DocPageData {
  const slugKey = `${groupSlug}:${docSlug}`;
  const isGettingStarted = groupSlug === "getting-started";
  const isInstall = docSlug === "installation";

  const code = isInstall
    ? `pip install swiftpy

# Verify installation
swiftpy --version`
    : `from swiftpy import Application

app = Application()

@app.get("/${groupSlug}/${docSlug}")
async def handler(request):
    return {
        "section": "${groupName}",
        "topic": "${docTitle}",
    }`;

  return {
    id: slugKey,
    slug: docSlug,
    groupSlug,
    groupName,
    title: docTitle,
    heroBadge: groupName,
    heroTitle: docTitle,
    heroDescription: isGettingStarted
      ? `Get up and running with ${docTitle} in SwiftPY. Follow clear conventions to scaffold and ship modern async Python applications.`
      : `Comprehensive guide to ${docTitle} in the ${groupName} module. Built for high-throughput async Python workloads.`,
    heroImage: null,
    introHeading: "Overview",
    introBody: `SwiftPY structures ${docTitle.toLowerCase()} around clean Python typing, async-first execution, and zero-boilerplate defaults so your team can move from prototype to production effortlessly.`,
    codeSnippet: {
      language: isInstall ? "bash" : "python",
      label: isInstall ? "Terminal" : "Python",
      code,
    },
    featuresHeading: "Key Highlights",
    features: [
      {
        icon: "zap",
        title: "Async-First Core",
        description: "Designed from the ground up for ASGI concurrency.",
      },
      {
        icon: "rocket",
        title: "Zero Boilerplate",
        description: "Sensible conventions with full manual override support.",
      },
      {
        icon: "shield",
        title: "Type Safe",
        description: "Static hints power validation, DI, and docs automatically.",
      },
      {
        icon: "puzzle",
        title: "Modular Design",
        description: "Compose features cleanly as your codebase grows.",
      },
    ],
    sections: [
      {
        id: "configuration",
        title: "Configuration & Usage",
        description: `Configure ${docTitle} using standard SwiftPY providers or environment-backed config files. All options integrate seamlessly with dependency injection.`,
      },
      {
        id: "best-practices",
        title: "Best Practices",
        description: `Keep handlers focused, validate incoming payloads via request schemas, and share reusable logic across ${groupName} services.`,
      },
      {
        id: "next-steps",
        title: "Next Steps",
        description: `Explore related guides in ${groupName} or switch back to Routing to inspect full HTTP endpoint patterns.`,
      },
    ],
    toc: [
      { id: "introduction", label: "Overview" },
      { id: "configuration", label: "Configuration & Usage" },
      { id: "best-practices", label: "Best Practices" },
      { id: "next-steps", label: "Next Steps" },
    ],
    exampleAnchorId: "introduction",
  };
}

export const DOC_PAGES_BY_KEY: Record<string, DocPageData> = {
  "routing:introduction": ROUTING_INTRO_PAGE,
  "getting-started:quick-start": {
    id: "getting-started:quick-start",
    slug: "quick-start",
    groupSlug: "getting-started",
    groupName: "Getting Started",
    title: "Quick Start",
    heroBadge: "Getting Started",
    heroTitle: "Quick Start",
    heroDescription:
      "Create your first SwiftPY web application in under two minutes with async routing, typed responses, and hot reload.",
    heroImage: null,
    introHeading: "Create Your First App",
    introBody:
      "Install SwiftPY in a virtual environment, create a main.py entrypoint, and start the development server with automatic reload.",
    codeSnippet: {
      language: "python",
      label: "Python",
      code: `from swiftpy import Application

app = Application()

@app.get("/")
async def welcome(request):
    return {"framework": "SwiftPY", "status": "ready"}

if __name__ == "__main__":
    app.run(reload=True)`,
    },
    featuresHeading: "What You Get Out of the Box",
    features: ROUTING_INTRO_PAGE.features,
    sections: [
      {
        id: "run-server",
        title: "Running the Server",
        description:
          "Launch your application locally with the SwiftPY CLI and watch requests stream in real time.",
        code: {
          language: "bash",
          label: "Terminal",
          code: `pip install swiftpy
swiftpy serve main:app --reload`,
        },
      },
      {
        id: "next-steps",
        title: "Next Steps",
        description:
          "Dive into Routing to structure your endpoints, or check Core Concepts to understand the Application container.",
      },
    ],
    toc: [
      { id: "introduction", label: "Create Your First App" },
      { id: "run-server", label: "Running the Server" },
      { id: "next-steps", label: "Next Steps" },
    ],
    exampleAnchorId: "introduction",
  },
  "routing:route-parameters": {
    ...ROUTING_INTRO_PAGE,
    id: "routing:route-parameters",
    slug: "route-parameters",
    title: "Route Parameters",
    heroBadge: "Routing",
    heroTitle: "Route Parameters",
    heroDescription:
      "Capture path segments, enforce parameter constraints, and parse typed query strings cleanly in SwiftPY handlers.",
    introHeading: "Dynamic Path Segments",
    introBody:
      "Route parameters allow you to bind URL segments directly to Python function arguments with automatic type coercion and 422/404 handling.",
    codeSnippet: {
      language: "python",
      label: "Python",
      code: `from swiftpy import Application

app = Application()

@app.get("/users/{user_id}/posts/{post_slug}")
async def get_user_post(request, user_id: int, post_slug: str):
    return {"user_id": user_id, "post_slug": post_slug}`,
    },
    sections: ROUTING_INTRO_PAGE.sections
      .slice(0, 2)
      .concat(ROUTING_INTRO_PAGE.sections.slice(-1)),
    toc: [
      { id: "introduction", label: "Dynamic Path Segments" },
      {
        id: "route-parameters",
        label: "Route Parameters",
        children: [
          { id: "path-parameters", label: "Path Parameters" },
          { id: "query-parameters", label: "Query Parameters" },
        ],
      },
      { id: "next-steps", label: "Next Steps" },
    ],
  },
  "routing:middleware": {
    ...ROUTING_INTRO_PAGE,
    id: "routing:middleware",
    slug: "middleware",
    title: "Middleware",
    heroBadge: "Routing",
    heroTitle: "Middleware",
    heroDescription:
      "Intercept incoming HTTP requests and outgoing responses for authentication, CORS, caching, and telemetry.",
    introHeading: "Middleware Pipeline",
    introBody:
      "Middleware wraps your route handlers in a clean async pipeline, letting you inspect headers, short-circuit unauthorized requests, or attach response metadata.",
    codeSnippet: {
      language: "python",
      label: "Python",
      code: `from swiftpy.auth import JWTGuard
from swiftpy.http.router import Router

router = Router(prefix="/v1/account", middleware=[JWTGuard])

@router.get("/profile")
async def profile(request):
    return {"user": request.user}`,
    },
    sections: ROUTING_INTRO_PAGE.sections.slice(3),
    toc: [
      { id: "introduction", label: "Middleware Pipeline" },
      { id: "middleware", label: "Middleware" },
      { id: "next-steps", label: "Next Steps" },
    ],
  },
  "routing:route-groups": {
    ...ROUTING_INTRO_PAGE,
    id: "routing:route-groups",
    slug: "route-groups",
    title: "Route Groups",
    heroBadge: "Routing",
    heroTitle: "Route Groups",
    heroDescription:
      "Organize large APIs into modular, versioned route groups sharing prefixes, tags, and middleware.",
    introHeading: "Grouping Endpoints",
    introBody:
      "Use Router and RouteGroup to keep related routes co-located without repeating path prefixes or guard middleware across every handler.",
    codeSnippet: {
      language: "python",
      label: "Python",
      code: `from swiftpy.http.router import RouteGroup, Router

router = Router(prefix="/v1/api")

@router.group("/docs")
def register_docs_routes(group: RouteGroup) -> None:
    @group.get("/versions")
    async def versions(request):
        return {"versions": ["v1.0.0"]}`,
    },
    sections: ROUTING_INTRO_PAGE.sections.slice(2),
    toc: [
      { id: "introduction", label: "Grouping Endpoints" },
      { id: "route-groups", label: "Route Groups" },
      { id: "middleware", label: "Middleware" },
      { id: "next-steps", label: "Next Steps" },
    ],
  },
};

export function getDocPage(groupSlug: string, docSlug: string): DocPageData {
  const key = `${groupSlug}:${docSlug}`;
  if (DOC_PAGES_BY_KEY[key]) {
    return DOC_PAGES_BY_KEY[key];
  }
  const group =
    DOC_NAV_GROUPS.find((g) => g.slug === groupSlug) ?? DOC_NAV_GROUPS[2];
  const item = group.items.find((i) => i.slug === docSlug) ?? group.items[0];
  return buildFallbackPage(group.slug, group.name, item.slug, item.title);
}

function slugifyHeading(text: string, usedIds: Map<string, number>): string {
  const base =
    text
      .toLowerCase()
      .replace(/<[^>]+>/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section";
  const count = usedIds.get(base) ?? 0;
  usedIds.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, "").trim();
}

function stripMarkdownToPlainText(markdown: string | null | undefined): string {
  if (!markdown) return "";
  return markdown
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function buildTocAndHtmlFromMarkdown(markdown: string): {
  html: string;
  toc: DocTocItem[];
} {
  const sanitized = markdownToHtml(markdown);
  if (!sanitized) {
    return { html: "", toc: [] };
  }

  const usedIds = new Map<string, number>();
  const toc: DocTocItem[] = [];

  const html = sanitized.replace(
    /<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (_full, tag: string, attrs: string, inner: string) => {
      const label = stripTags(inner);
      const id = slugifyHeading(label, usedIds);
      const level = tag.toLowerCase();

      if (level === "h2") {
        toc.push({ id, label });
      } else if (toc.length > 0) {
        const last = toc[toc.length - 1];
        last.children = [...(last.children ?? []), { id, label }];
      } else {
        toc.push({ id, label });
      }

      const cleanAttrs = attrs.replace(/\s+id=(["']).*?\1/i, "");
      return `<${tag}${cleanAttrs} id="${id}" class="scroll-mt-24">${inner}</${tag}>`;
    }
  );

  return {
    html,
    toc: toc.length > 0 ? toc : [{ id: "overview", label: "Overview" }],
  };
}

export interface LiveDocsDataset {
  versions: DocVersionOption[];
  groupsByVersion: Record<string, DocNavGroup[]>;
  pagesByKey: Record<string, DocPageData>;
  groupFallbackByKey: Record<string, DocPageData>;
}

export function buildPageFromLiveGroupAndDoc(
  group: PublicDocGroupDto,
  doc?: PublicDocItemDto | null
): DocPageData {
  const heroImage = resolveDocGroupImageUrl(group.image);
  const plainGroupDesc = stripMarkdownToPlainText(group.description);
  const trimmedExampleLink = group.example_link?.trim() || null;

  if (doc) {
    const { html, toc } = buildTocAndHtmlFromMarkdown(doc.content);
    return {
      id: `${group.slug}:${doc.slug}`,
      slug: doc.slug,
      groupSlug: group.slug,
      groupName: group.name,
      title: doc.title,
      heroBadge: group.name,
      heroTitle: doc.title,
      heroDescription:
        plainGroupDesc || `Documentation for ${doc.title} in ${group.name}.`,
      heroImage,
      exampleLink: trimmedExampleLink,
      introHeading: doc.title,
      introBody: "",
      codeSnippet: { language: "python", label: "Python", code: "" },
      features: [],
      sections: [],
      toc,
      exampleAnchorId: toc[0]?.id ?? "overview",
      rawMarkdown: doc.content,
      renderedHtml: html,
    };
  }

  const groupHtml = buildTocAndHtmlFromMarkdown(group.description ?? "");
  return {
    id: `${group.slug}:overview`,
    slug: "",
    groupSlug: group.slug,
    groupName: group.name,
    title: group.name,
    heroBadge: group.name,
    heroTitle: group.name,
    heroDescription: plainGroupDesc || `Documentation for ${group.name}.`,
    heroImage,
    exampleLink: trimmedExampleLink,
    introHeading: group.name,
    introBody:
      plainGroupDesc ||
      `Select a topic under ${group.name} from the sidebar to read its documentation.`,
    codeSnippet: { language: "python", label: "Python", code: "" },
    features: [],
    sections: [],
    toc:
      groupHtml.toc.length > 0
        ? groupHtml.toc
        : [{ id: "introduction", label: group.name }],
    exampleAnchorId: groupHtml.toc[0]?.id ?? "introduction",
    rawMarkdown: group.description ?? null,
    renderedHtml: groupHtml.html || null,
  };
}

export function resolvePageFromGroupDto(
  group: PublicDocGroupDto,
  targetDocSlug?: string | null
): { page: DocPageData; navGroup: DocNavGroup } {
  const activeDocs = (group.docs ?? [])
    .filter((doc) => doc.is_active !== false)
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);

  const matchedDoc =
    (targetDocSlug
      ? activeDocs.find((doc) => doc.slug === targetDocSlug)
      : undefined) ??
    activeDocs[0] ??
    null;

  return {
    page: buildPageFromLiveGroupAndDoc(group, matchedDoc),
    navGroup: {
      name: group.name,
      slug: group.slug,
      icon: group.icon,
      image: resolveDocGroupImageUrl(group.image),
      description: group.description,
      exampleLink: group.example_link?.trim() || null,
      defaultExpanded: true,
      items: activeDocs.map((doc) => ({
        title: doc.title,
        slug: doc.slug,
      })),
    },
  };
}

export function buildLiveDocsDataset(
  apiVersions: PublicDocVersionDto[],
  apiGroups: PublicDocGroupDto[]
): LiveDocsDataset | null {
  const activeGroups = apiGroups
    .filter((group) => group.is_active !== false)
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);

  const activeVersions = apiVersions
    .filter((version) => version.is_active !== false)
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);

  if (activeVersions.length === 0 && activeGroups.length === 0) {
    return null;
  }

  const versions: DocVersionOption[] =
    activeVersions.length > 0
      ? activeVersions.map((version, index) => ({
          id: version.id,
          version: version.version,
          slug: version.slug,
          label: index === 0 ? "Latest" : undefined,
        }))
      : [
          {
            id: activeGroups[0]?.doc_version_id ?? 1,
            version: "v1.0.0",
            slug: "v1.0.0",
            label: "Latest",
          },
        ];

  const groupsByVersion: Record<string, DocNavGroup[]> = {};
  const pagesByKey: Record<string, DocPageData> = {};
  const groupFallbackByKey: Record<string, DocPageData> = {};

  for (const version of versions) {
    const versionGroups =
      activeVersions.length > 0
        ? activeGroups.filter((group) => group.doc_version_id === version.id)
        : activeGroups;

    groupsByVersion[version.slug] = versionGroups.map((group, groupIdx) => {
      const groupDocs = (group.docs ?? [])
        .filter((doc) => doc.is_active !== false)
        .slice()
        .sort(
          (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id
        );

      const heroImage = resolveDocGroupImageUrl(group.image);
      const trimmedExampleLink = group.example_link?.trim() || null;

      groupFallbackByKey[`${version.slug}:${group.slug}`] =
        buildPageFromLiveGroupAndDoc(group, null);

      for (const doc of groupDocs) {
        const key = `${version.slug}:${group.slug}:${doc.slug}`;
        pagesByKey[key] = buildPageFromLiveGroupAndDoc(group, doc);
      }

      return {
        name: group.name,
        slug: group.slug,
        icon: group.icon,
        image: heroImage,
        description: group.description,
        exampleLink: trimmedExampleLink,
        defaultExpanded: groupIdx < 3 || groupDocs.length > 0,
        items: groupDocs.map((doc) => ({
          title: doc.title,
          slug: doc.slug,
        })),
      };
    });
  }

  return { versions, groupsByVersion, pagesByKey, groupFallbackByKey };
}
