import assert from "node:assert/strict";
import { afterEach, before, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import { buildLiveDocsDataset, DOC_NAV_GROUPS } from "../app/docs/api/docs.data";
import { getPublicDocBySlugApi } from "../app/docs/api/docs.api";
import { fetchPublicDocBySlugServer } from "../app/docs/api/docs.server";
import apiClient from "../app/api/interceptor";
import DocsClient from "../app/docs/components/DocsClient";
import usePublicDocStore from "../app/docs/stores/doc.store";
import type {
  PublicDocGroupDto,
  PublicDocVersionDto,
} from "../app/docs/types/docs.type";

const SAMPLE_VERSIONS: PublicDocVersionDto[] = [
  {
    id: 1,
    version: "v1.0.0",
    slug: "v1.0.0",
    description: "Latest",
    sort_order: 1,
    is_active: true,
  },
];

const SAMPLE_GROUPS: PublicDocGroupDto[] = [
  {
    id: 10,
    name: "Installation",
    slug: "installation",
    doc_version_id: 1,
    parent_id: null,
    description: null,
    sort_order: 1,
    icon: "rocket",
    image: null,
    example_link: null,
    is_active: true,
    docs: [
      {
        id: 101,
        title: "Setup Guide",
        slug: "setup-guide",
        content: "# Setup",
        doc_version_id: 1,
        doc_group_id: 10,
        sort_order: 1,
        is_active: true,
      },
    ],
  },
  {
    id: 20,
    name: "Core Concepts",
    slug: "core-concepts",
    doc_version_id: 1,
    parent_id: null,
    description: null,
    sort_order: 2,
    icon: "box",
    image: null,
    example_link: null,
    is_active: true,
    docs: [
      {
        id: 201,
        title: "Application",
        slug: "application",
        content: "# App",
        doc_version_id: 1,
        doc_group_id: 20,
        sort_order: 1,
        is_active: true,
      },
    ],
  },
  {
    id: 30,
    name: "Routing",
    slug: "routing",
    doc_version_id: 1,
    parent_id: null,
    description: null,
    sort_order: 3,
    icon: "network",
    image: null,
    example_link: null,
    is_active: true,
    docs: [
      {
        id: 301,
        title: "Middleware",
        slug: "middleware",
        content: "# Middleware",
        doc_version_id: 1,
        doc_group_id: 30,
        sort_order: 1,
        is_active: true,
      },
    ],
  },
];

describe("DocsSidebar default group expansion", () => {
  let activeRoot: Root | null = null;
  let activeContainer: HTMLDivElement | null = null;
  let activeQueryClient: QueryClient | null = null;

  before(() => {
    ensureDomEnvironment();
    const g = globalThis as Record<string, unknown>;
    if (typeof g.IntersectionObserver === "undefined") {
      g.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    if (typeof window !== "undefined" && typeof window.scrollTo !== "function") {
      window.scrollTo = () => {};
    }
  });

  afterEach(async () => {
    usePublicDocStore.setState({
      selectedVersionSlug: "v1.0.0",
      activeGroupSlug: "routing",
      activeDocSlug: "introduction",
      expandedGroups: {},
      mobileNavOpen: false,
      activeHeadingId: "introduction",
    });

    if (activeRoot) {
      await act(async () => {
        activeRoot?.unmount();
      });
      activeRoot = null;
    }
    if (activeContainer && activeContainer.parentNode) {
      activeContainer.parentNode.removeChild(activeContainer);
      activeContainer = null;
    }
    activeQueryClient?.clear();
    activeQueryClient = null;
  });

  async function renderDocs(ui: ReactElement): Promise<HTMLDivElement> {
    activeQueryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
        mutations: { retry: false, gcTime: Infinity },
      },
    });
    const container = document.createElement("div");
    document.body.appendChild(container);
    activeContainer = container;
    activeRoot = createRoot(container);

    await act(async () => {
      activeRoot?.render(
        <QueryClientProvider client={activeQueryClient!}>{ui}</QueryClientProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    return container;
  }

  it("marks only the first doc group as defaultExpanded in both fallback and live datasets", () => {
    assert.deepEqual(
      DOC_NAV_GROUPS.map((group) => Boolean(group.defaultExpanded)),
      DOC_NAV_GROUPS.map((_, index) => index === 0),
    );

    const dataset = buildLiveDocsDataset(SAMPLE_VERSIONS, SAMPLE_GROUPS);
    assert.ok(dataset, "Expected live dataset");
    assert.deepEqual(
      dataset.groupsByVersion["v1.0.0"].map((group) =>
        Boolean(group.defaultExpanded),
      ),
      [true, false, false],
    );
  });

  it("expands only the first doc group by default aside from Meet SwiftPY and Quick Start, and toggles cleanly on first click", async () => {
    const container = await renderDocs(
      <DocsClient
        standalonePage="meet-swiftpy"
        initialVersions={SAMPLE_VERSIONS}
        initialGroups={SAMPLE_GROUPS}
      />,
    );

    const nav = container.querySelector('nav[aria-label="Documentation navigation"]');
    assert.ok(nav, "Expected documentation sidebar navigation");

    const meetLink = nav.querySelector('a[href="/docs/meet-swiftpy"]');
    const quickStartLink = nav.querySelector('a[href="/docs/quick-start"]');
    assert.ok(meetLink, "Expected Meet SwiftPY standalone nav link");
    assert.ok(quickStartLink, "Expected Quick Start standalone nav link");

    const groupButtons = Array.from(nav.querySelectorAll("button"));
    assert.equal(groupButtons.length, 3);
    assert.equal(groupButtons[0].getAttribute("aria-expanded"), "true");
    assert.equal(groupButtons[1].getAttribute("aria-expanded"), "false");
    assert.equal(groupButtons[2].getAttribute("aria-expanded"), "false");
    assert.ok(groupButtons[0].querySelector(".lucide-chevron-down"));
    assert.ok(groupButtons[1].querySelector(".lucide-chevron-right"));
    assert.ok(groupButtons[2].querySelector(".lucide-chevron-right"));

    assert.ok(nav.textContent?.includes("Setup Guide"));
    assert.equal(nav.textContent?.includes("Application"), false);
    assert.equal(nav.textContent?.includes("Middleware"), false);

    // Collapsing the first group must happen on the very first click
    await act(async () => {
      groupButtons[0].click();
    });
    assert.equal(groupButtons[0].getAttribute("aria-expanded"), "false");
    assert.ok(groupButtons[0].querySelector(".lucide-chevron-right"));
    assert.equal(nav.textContent?.includes("Setup Guide"), false);

    // Expanding the second group must happen on the very first click
    await act(async () => {
      groupButtons[1].click();
    });
    assert.equal(groupButtons[1].getAttribute("aria-expanded"), "true");
    assert.ok(groupButtons[1].querySelector(".lucide-chevron-down"));
    assert.ok(nav.textContent?.includes("Application"));
  });

  it("still expands the active group when navigating directly to a page inside a later group", async () => {
    const container = await renderDocs(
      <DocsClient
        initialGroupSlug="routing"
        initialDocSlug="middleware"
        initialDoc={SAMPLE_GROUPS[2].docs?.[0] ?? null}
        initialGroup={SAMPLE_GROUPS[2]}
        initialVersions={SAMPLE_VERSIONS}
        initialGroups={SAMPLE_GROUPS}
      />,
    );

    const nav = container.querySelector('nav[aria-label="Documentation navigation"]');
    assert.ok(nav);
    const groupButtons = Array.from(nav.querySelectorAll("button"));
    assert.equal(groupButtons.length, 3);
    assert.equal(groupButtons[0].getAttribute("aria-expanded"), "true");
    assert.equal(groupButtons[1].getAttribute("aria-expanded"), "false");
    assert.equal(groupButtons[2].getAttribute("aria-expanded"), "true");
    assert.ok(nav.textContent?.includes("Middleware"));
  });

  it("scopes public doc slug lookups by groupSlug on client and server", async () => {
    const originalAdapter = apiClient.defaults.adapter;
    const originalFetch = globalThis.fetch;
    const seenClientRequests: Array<{ url?: string; params?: unknown }> = [];
    const seenServerUrls: string[] = [];

    apiClient.defaults.adapter = async (config) => {
      seenClientRequests.push({ url: config.url, params: config.params });
      return {
        data: { status: true, message: "ok", data: null },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      seenServerUrls.push(String(input));
      return new Response(JSON.stringify({ status: true, message: "ok", data: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    try {
      await getPublicDocBySlugApi("introduction", "routing");
      await getPublicDocBySlugApi("introduction");
      await fetchPublicDocBySlugServer("introduction", "routing");
      await fetchPublicDocBySlugServer("introduction");
    } finally {
      apiClient.defaults.adapter = originalAdapter;
      globalThis.fetch = originalFetch;
    }

    assert.deepEqual(seenClientRequests[0], {
      url: "/api/docs/content/introduction",
      params: { group: "routing" },
    });
    assert.deepEqual(seenClientRequests[1], {
      url: "/api/docs/content/introduction",
      params: undefined,
    });
    assert.match(seenServerUrls[0], /\/api\/docs\/content\/introduction\?group=routing$/);
    assert.match(seenServerUrls[1], /\/api\/docs\/content\/introduction$/);
  });

  it("renders Need Help card sticky inside DocsToc and removes Understand this page and sidebar Need Help card", async () => {
    const container = await renderDocs(
      <DocsClient
        initialGroupSlug="installation"
        initialDocSlug="setup-guide"
        initialDoc={SAMPLE_GROUPS[0].docs?.[0] ?? null}
        initialGroup={SAMPLE_GROUPS[0]}
        initialVersions={SAMPLE_VERSIONS}
        initialGroups={SAMPLE_GROUPS}
      />,
    );

    const asides = Array.from(container.querySelectorAll("aside"));
    assert.ok(asides.length >= 2);
    const sidebarAside = asides[0];
    const tocAside = asides[asides.length - 1];

    assert.equal(sidebarAside.textContent?.includes("Need Help?"), false);
    assert.equal(container.textContent?.includes("Understand this page"), false);
    assert.ok(tocAside.textContent?.includes("Need Help?"));
    assert.ok(tocAside.querySelector('a[href="/community"]'));
    assert.ok(tocAside.querySelector(".sticky"));
    assert.ok(tocAside.querySelector(".mt-auto.shrink-0"));
  });
});
