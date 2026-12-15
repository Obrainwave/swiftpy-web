import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, before, describe, it } from "node:test";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ensureDomEnvironment } from "./dom-env";

ensureDomEnvironment();

import DocsClient from "../app/docs/components/DocsClient";
import { DocsHeroBanner } from "../app/docs/components/DocsHeroBanner";
import { STANDALONE_DOC_PAGES } from "../app/docs/data/standalone-pages";
import type { DocPageData, StandaloneDocSlug } from "../app/docs/types/docs.type";

const SAMPLE_DOC: DocPageData = {
  id: "request-intro",
  slug: "introduction",
  groupSlug: "request",
  groupName: "Request",
  title: "Introduction",
  heroBadge: "Request",
  heroTitle: "Request",
  heroDescription: "Inspect incoming HTTP request data cleanly.",
  heroImage: "http://localhost:8888/v1/api/storage/doc_groups/sample.webp",
  introHeading: "Overview",
  introBody: "Overview body",
  codeSnippet: {
    language: "python",
    label: "main.py",
    code: "print('ok')",
  },
  featuresHeading: "Features",
  features: [],
  sections: [],
  toc: [],
};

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

async function renderBanner(element: ReactElement): Promise<void> {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = document.createElement("div");
  document.body.appendChild(activeContainer);
  activeRoot = createRoot(activeContainer);
  await act(async () => {
    activeRoot?.render(element);
  });
}

afterEach(async () => {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  activeContainer?.remove();
  activeContainer = null;
  activeQueryClient?.clear();
  activeQueryClient = null;
});

describe("DocsHeroBanner 3D hero image", () => {
  it("renders a 3D perspective stage, backing slab, elevated artwork layer, and interactive tilt", async () => {
    await renderBanner(
      <DocsHeroBanner doc={SAMPLE_DOC} onViewExample={() => undefined} />,
    );

    const img = activeContainer?.querySelector("img");
    assert.ok(img, "expected hero image element");

    const stage = activeContainer?.querySelector(
      '[data-testid="docs-hero-3d-stage"]',
    ) as HTMLDivElement | null;
    const card = activeContainer?.querySelector(
      '[data-testid="docs-hero-3d-card"]',
    ) as HTMLDivElement | null;

    assert.ok(stage, "expected 3D perspective stage");
    assert.ok(card, "expected 3D tilted card");
    assert.equal(stage.style.perspective, "1000px");
    assert.equal(card.style.transformStyle, "preserve-3d");
    assert.match(card.style.transform, /rotateX\(5deg\).*rotateY\(-11deg\)/);

    Object.defineProperty(stage, "getBoundingClientRect", {
      configurable: true,
      value: () => ({
        left: 0,
        top: 0,
        width: 200,
        height: 200,
        right: 200,
        bottom: 200,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }),
    });

    await act(async () => {
      stage.dispatchEvent(
        new window.MouseEvent("mousemove", {
          bubbles: true,
          clientX: 180,
          clientY: 20,
        }),
      );
    });

    assert.match(card.style.transform, /rotateX\(7\.2deg\) rotateY\(8\.8deg\)/);
    assert.match(card.style.transform, /scale\(1\.03\)/);

    await act(async () => {
      stage.dispatchEvent(new window.MouseEvent("mouseout", { bubbles: true }));
    });

    assert.match(card.style.transform, /rotateX\(5deg\).*rotateY\(-11deg\)/);
    assert.match(card.style.transform, /scale\(1\)/);
  });

  it("renders 3D hero banner images in DocsClient for meet-swiftpy and quick-start", async () => {
    const cases: Array<{
      slug: StandaloneDocSlug;
      expectedSrc: string;
      expectedTitle: string;
    }> = [
      {
        slug: "meet-swiftpy",
        expectedSrc: "/images/meet-swiftpy.webp",
        expectedTitle: "Meet SwiftPY",
      },
      {
        slug: "quick-start",
        expectedSrc: "/images/quick-start.webp",
        expectedTitle: "Quick Start",
      },
    ];

    for (const testCase of cases) {
      const publicAssetPath = path.resolve(
        process.cwd(),
        "public",
        testCase.expectedSrc.replace(/^\/+/, ""),
      );
      assert.ok(
        fs.existsSync(publicAssetPath),
        `Expected hero image file to exist at ${publicAssetPath}`,
      );
      assert.equal(
        STANDALONE_DOC_PAGES[testCase.slug].heroImage,
        testCase.expectedSrc,
      );

      activeQueryClient = new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
          mutations: { retry: false, gcTime: Infinity },
        },
      });

      await renderBanner(
        <QueryClientProvider client={activeQueryClient}>
          <DocsClient
            standalonePage={testCase.slug}
            initialVersions={[
              {
                id: 1,
                version: "v1.0.0",
                slug: "v1.0.0",
                description: null,
                sort_order: 1,
              },
            ]}
            initialGroups={[]}
          />
        </QueryClientProvider>,
      );

      const stage = activeContainer?.querySelector(
        '[data-testid="docs-hero-3d-stage"]',
      ) as HTMLDivElement | null;
      const card = activeContainer?.querySelector(
        '[data-testid="docs-hero-3d-card"]',
      ) as HTMLDivElement | null;
      const img = stage?.querySelector("img") as HTMLImageElement | null;

      assert.ok(stage, `Expected 3D stage for ${testCase.slug}`);
      assert.ok(card, `Expected 3D card for ${testCase.slug}`);
      assert.ok(img, `Expected hero image element for ${testCase.slug}`);
      assert.equal(img.getAttribute("src"), testCase.expectedSrc);
      assert.equal(
        img.getAttribute("alt"),
        `${testCase.expectedTitle} illustration`,
      );
      assert.equal(stage.style.perspective, "1000px");
      assert.equal(card.style.transformStyle, "preserve-3d");
      assert.match(card.style.transform, /rotateX\(5deg\).*rotateY\(-11deg\)/);

      activeQueryClient.clear();
      activeQueryClient = null;
    }
  });
});
