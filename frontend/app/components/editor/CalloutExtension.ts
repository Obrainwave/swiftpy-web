"use client";

import { ReactNodeViewRenderer } from "@tiptap/react";
import { CalloutNode } from "@/lib/editor/callout-node";
import { CalloutView } from "./CalloutView";

export const CalloutExtension = CalloutNode.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CalloutView, {
      stopEvent: ({ event }) => {
        const target = event.target as { closest?: (selector: string) => unknown } | null;
        if (!target || typeof target.closest !== "function") {
          return false;
        }
        return Boolean(target.closest("[data-callout-controls]"));
      },
    });
  },
});
