"use client";

import React, { useMemo } from "react";
import { addHeadingIds, markdownToHtml } from "@/lib/editor/markdown";
import {
  type PublishedHtmlSegment,
  splitPublishedHtmlBlocks,
} from "@/lib/editor/published-blocks";
import { PublishedCallout } from "./PublishedCallout";
import { PublishedCodeBlock } from "./PublishedCodeBlock";

export function renderPublishedSegments(
  segments: PublishedHtmlSegment[],
  keyPrefix = "seg",
): React.ReactNode {
  return segments.map((segment, index) => {
    const key = `${keyPrefix}-${index}`;
    if (segment.kind === "code") {
      return (
        <PublishedCodeBlock
          key={key}
          snippet={{
            language: segment.language,
            label: segment.label,
            code: segment.code,
          }}
        />
      );
    }

    if (segment.kind === "callout") {
      return (
        <PublishedCallout
          key={key}
          type={segment.calloutType}
          label={segment.label}
        >
          {renderPublishedSegments(segment.segments, `${key}-body`)}
        </PublishedCallout>
      );
    }

    return (
      <div
        key={key}
        className="published-content max-w-none"
        dangerouslySetInnerHTML={{ __html: segment.html }}
      />
    );
  });
}

interface PublishedRichContentProps {
  html?: string | null;
  markdown?: string | null;
  keyPrefix?: string;
  withHeadingIds?: boolean;
  className?: string;
}

export function PublishedRichContent({
  html,
  markdown,
  keyPrefix = "rich",
  withHeadingIds = false,
  className = "space-y-5",
}: PublishedRichContentProps) {
  const segments = useMemo(() => {
    let source = html?.trim() ?? "";
    if (!source && markdown?.trim()) {
      source = markdownToHtml(markdown);
    }
    if (!source) return [];
    if (withHeadingIds) {
      source = addHeadingIds(source, { decodeLabels: true }).html;
    }
    return splitPublishedHtmlBlocks(source);
  }, [html, markdown, withHeadingIds]);

  if (segments.length === 0) {
    return null;
  }

  return <div className={className}>{renderPublishedSegments(segments, keyPrefix)}</div>;
}
