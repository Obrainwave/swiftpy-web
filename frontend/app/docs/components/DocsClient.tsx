"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, Sparkles } from "lucide-react";
import useAuthStore from "@/app/auth/stores/auth.store";
import { useDoc, type UseDocOptions } from "../hooks/useDoc";
import { STANDALONE_DOC_PAGES } from "../data/standalone-pages";
import { DocsAssistantDrawer } from "./DocsAssistantDrawer";
import { DocsContent } from "./DocsContent";
import { DocsSidebar } from "./DocsSidebar";
import { DocsToc } from "./DocsToc";
import { VersionSelect } from "./VersionSelect";

export default function DocsClient(props: UseDocOptions) {
  const router = useRouter();
  const {
    versions,
    groups,
    liveDataset,
    isLoading,
    currentVersion,
    currentDoc: selectedDoc,
    assistantDoc,
    prevDoc,
    nextDoc,
    selectedVersionSlug,
    activeGroupSlug,
    activeDocSlug,
    expandedGroups,
    mobileNavOpen,
    activeHeadingId,
    setVersion,
    selectDoc,
    toggleGroup,
    setMobileNavOpen,
    setActiveHeadingId,
  } = useDoc(props);
  const currentDoc = props.standalonePage
    ? STANDALONE_DOC_PAGES[props.standalonePage]
    : selectedDoc;
  const isAuthInitialized = useAuthStore((state) => state.isInitialized);
  const assistantGroup =
    assistantDoc?.group ?? null;
  const assistantAvailable = Boolean(
    !props.standalonePage &&
      assistantDoc &&
      assistantGroup &&
      assistantDoc.is_active !== false &&
      assistantGroup.is_active !== false &&
      assistantDoc.doc_version_id === assistantGroup.doc_version_id &&
      assistantDoc.doc_version_id === currentVersion.id
  );
  const assistantPageKey = assistantAvailable
    ? `${assistantDoc?.id}:${selectedVersionSlug}`
    : "";
  const [assistantOpenPageKey, setAssistantOpenPageKey] = useState<string | null>(
    null
  );
  const assistantTriggerRef = useRef<HTMLButtonElement | null>(null);

  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeGroupSlug, activeDocSlug, props.standalonePage]);

  useEffect(() => {
    const headingIds = currentDoc.toc.flatMap((item) => [
      item.id,
      ...(item.children?.map((child) => child.id) ?? []),
    ]);

    if (headingIds.length > 0) {
      setActiveHeadingId(headingIds[0]);
    }

    const elements = headingIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible.length > 0) {
          setActiveHeadingId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-96px 0px -65% 0px",
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [currentDoc, setActiveHeadingId]);

  const handleSelectVersion = (slug: string) => {
    setVersion(slug);
    if (props.standalonePage) return;
    const nextVersionGroups = liveDataset?.groupsByVersion[slug] ?? [];
    const targetGroup =
      nextVersionGroups.find((g) => g.items.length > 0) ??
      nextVersionGroups[0];
    const targetItem = targetGroup?.items[0];
    if (targetGroup && targetItem) {
      selectDoc(targetGroup.slug, targetItem.slug);
      router.push(
        `/docs/${encodeURIComponent(targetGroup.slug)}/${encodeURIComponent(targetItem.slug)}`
      );
    } else {
      router.push("/docs");
    }
  };

  const handleExplainPage = (trigger: HTMLButtonElement) => {
    if (!isAuthInitialized || !assistantAvailable) return;
    assistantTriggerRef.current = trigger;
    setAssistantOpenPageKey(assistantPageKey);
  };

  return (
    <div className="w-full min-w-0 flex-1 bg-background text-foreground transition-colors">
      <div className="mx-auto w-full min-w-0 max-w-8xl">
        {/* Mobile Docs Bar (shown below lg breakpoint) */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-2 py-2.5 sm:px-4 xl:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-background-alt cursor-pointer lg:hidden"
          >
            <Menu className="h-4 w-4 text-primary" />
            <span>Menu</span>
          </button>

          <div className="lg:hidden">
            <VersionSelect
              versions={versions}
              selectedSlug={selectedVersionSlug}
              onSelect={handleSelectVersion}
            />
          </div>
          <button
            type="button"
            onClick={(event) => handleExplainPage(event.currentTarget)}
            disabled={!isAuthInitialized || !assistantAvailable}
            aria-label="Explain this page"
            title={
              assistantAvailable
                ? "Explain this page"
                : "The assistant is available on published documentation pages"
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-background-alt disabled:cursor-not-allowed disabled:opacity-50 lg:ml-auto"
          >
            <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="hidden sm:inline">Explain</span>
          </button>
        </div>

        {/* 3-Column Documentation Layout */}
        <div className="flex w-full min-w-0">
          <DocsSidebar
            versions={versions}
            selectedVersionSlug={selectedVersionSlug}
            onSelectVersion={handleSelectVersion}
            groups={groups}
            isLoading={isLoading}
            activeGroupSlug={activeGroupSlug}
            activeDocSlug={activeDocSlug}
            standalonePage={props.standalonePage}
            expandedGroups={expandedGroups}
            onToggleGroup={toggleGroup}
            onSelectDoc={selectDoc}
            mobileOpen={mobileNavOpen}
            onCloseMobile={() => setMobileNavOpen(false)}
          />

          <DocsContent
            doc={currentDoc}
            versions={versions}
            selectedVersionSlug={selectedVersionSlug}
            onSelectVersion={handleSelectVersion}
            onSelectDoc={selectDoc}
            prevDoc={props.standalonePage ? null : prevDoc}
            nextDoc={props.standalonePage ? null : nextDoc}
            standalone={Boolean(props.standalonePage)}
          />

          <DocsToc
            items={currentDoc.toc}
            activeId={activeHeadingId}
            onSelectHeading={setActiveHeadingId}
            onExplainPage={handleExplainPage}
            explainDisabled={!isAuthInitialized || !assistantAvailable}
          />
        </div>
      </div>
      {assistantAvailable && assistantDoc && assistantGroup && (
        <DocsAssistantDrawer
          open={assistantOpenPageKey === assistantPageKey}
          pageKey={assistantPageKey}
          page={assistantDoc}
          group={assistantGroup}
          version={currentVersion}
          triggerRef={assistantTriggerRef}
          onClose={() => setAssistantOpenPageKey(null)}
        />
      )}
    </div>
  );
}
