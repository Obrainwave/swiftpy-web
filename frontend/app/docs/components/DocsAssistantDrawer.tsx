"use client";

import React, {
  type KeyboardEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { isAxiosError } from "axios";
import { LoaderCircle, MessageSquare, Send, Sparkles, Trash2, X } from "lucide-react";
import apiClient from "@/app/api/interceptor";
import { getApiErrorMessage } from "@/app/api/error";
import useAuthStore from "@/app/auth/stores/auth.store";
import { markdownToHtml } from "@/lib/editor/markdown";
import type {
  DocVersionOption,
  PublicDocGroupDto,
  PublicDocItemDto,
} from "../types/docs.type";

interface AssistantSource {
  title: string;
  version: string;
  url: string;
}

interface AssistantMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  evidence_status?: string | null;
  sources?: AssistantSource[];
}

interface AssistantConversation {
  id: string;
  page: {
    revision: string;
  };
  messages: AssistantMessage[];
}

interface ApiEnvelope<T> {
  status: boolean;
  message: string;
  data: T;
}

interface DocsAssistantDrawerProps {
  open: boolean;
  pageKey: string;
  page: PublicDocItemDto | null;
  group: PublicDocGroupDto | null;
  version: DocVersionOption;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

async function computePageRevision(
  page: PublicDocItemDto,
  group: PublicDocGroupDto,
  version: DocVersionOption
): Promise<string> {
  const content = `${group.description ?? ""}\n\n${page.content}`.trim();
  const source = [
    version.id,
    version.version,
    group.id,
    group.name,
    page.id,
    page.title,
    content,
  ].join("\0");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(source)
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function renderAssistantMarkdown(markdown: string): string {
  return markdownToHtml(markdown)
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, "$1")
    .replace(/<img\b[^>]*>/gi, "");
}

export function DocsAssistantDrawer({
  open,
  pageKey,
  page,
  group,
  version,
  triggerRef,
  onClose,
}: DocsAssistantDrawerProps) {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const startedPageKeyRef = useRef<string | null>(null);
  const previousPageKeyRef = useRef(pageKey);
  const wasOpenRef = useRef(false);

  const storageKey = user?.id
    ? `swiftpy_docs_assistant:${user.id}:${pageKey}`
    : null;

  const startConversation = useCallback(async () => {
    if (!page || !group || !storageKey) return;
    const controller = new AbortController();
    activeRequestRef.current = controller;
    setError(null);
    setIsLoading(true);
    try {
      const savedId = window.localStorage.getItem(storageKey);
      if (savedId) {
        try {
          const restored = await apiClient.get<ApiEnvelope<AssistantConversation>>(
            `/account/ai/conversations/${encodeURIComponent(savedId)}`,
            { signal: controller.signal, timeout: 55_000 }
          );
          setConversationId(restored.data.data.id);
          setMessages(restored.data.data.messages);
          return;
        } catch (restoreError) {
          if (
            !isAxiosError(restoreError) ||
            ![404, 409].includes(restoreError.response?.status ?? 0)
          ) {
            throw restoreError;
          }
          window.localStorage.removeItem(storageKey);
          if (restoreError.response?.status === 409) throw restoreError;
        }
      }

      const expectedRevision = await computePageRevision(page, group, version);
      const created = await apiClient.post<ApiEnvelope<AssistantConversation>>(
        "/account/ai/conversations",
        {
          doc_slug: page.slug,
          version_slug: version.slug,
          expected_revision: expectedRevision,
        },
        { signal: controller.signal, timeout: 55_000 }
      );
      const result = created.data.data;
      window.localStorage.setItem(storageKey, result.id);
      setConversationId(result.id);
      setMessages(result.messages);
    } catch (requestError) {
      if (!isAxiosError(requestError) || requestError.code !== "ERR_CANCELED") {
        setError(
          getApiErrorMessage(
            requestError,
            "The assistant could not load this page. Please retry."
          )
        );
      }
    } finally {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
        setIsLoading(false);
      }
    }
  }, [group, page, storageKey, version]);

  useEffect(() => {
    if (previousPageKeyRef.current === pageKey) return;
    previousPageKeyRef.current = pageKey;
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;
    startedPageKeyRef.current = null;
    setConversationId(null);
    setMessages([]);
    setError(null);
    setIsLoading(false);
    setIsSending(false);
  }, [pageKey]);

  useEffect(() => {
    if (!open || !isInitialized || !isAuthenticated || !page || !group) return;
    if (startedPageKeyRef.current === pageKey) return;
    startedPageKeyRef.current = pageKey;
    void startConversation();
  }, [group, isAuthenticated, isInitialized, open, page, pageKey, startConversation]);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        triggerRef.current?.focus();
        wasOpenRef.current = false;
      }
      return;
    }
    wasOpenRef.current = true;
    const previousFocus = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = originalOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, triggerRef]);

  useEffect(() => {
    if (open && isAuthenticated && conversationId && !isLoading) {
      inputRef.current?.focus();
    }
  }, [conversationId, isAuthenticated, isLoading, open]);

  const sendMessage = async () => {
    if (!conversationId || !draft.trim() || isSending || draft.length > 4000) return;
    const content = draft.trim();
    setDraft("");
    setError(null);
    setIsSending(true);
    const controller = new AbortController();
    activeRequestRef.current = controller;
    try {
      const response = await apiClient.post<
        ApiEnvelope<{ messages: AssistantMessage[] }>
      >(
        `/account/ai/conversations/${encodeURIComponent(conversationId)}/messages`,
        { content },
        { signal: controller.signal, timeout: 55_000 }
      );
      setMessages((current) => [...current, ...response.data.data.messages]);
    } catch (requestError) {
      setDraft(content);
      if (!isAxiosError(requestError) || requestError.code !== "ERR_CANCELED") {
        setError(
          getApiErrorMessage(
            requestError,
            "The assistant could not respond. Your message is still available to retry."
          )
        );
      }
    } finally {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
        setIsSending(false);
      }
    }
  };

  const deleteConversation = async () => {
    if (!conversationId || !storageKey || isSending || isLoading) return;
    if (!window.confirm("Delete this conversation and its saved messages?")) return;
    setError(null);
    try {
      await apiClient.delete(
        `/account/ai/conversations/${encodeURIComponent(conversationId)}`
      );
      window.localStorage.removeItem(storageKey);
      setConversationId(null);
      setMessages([]);
      startedPageKeyRef.current = null;
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "The conversation could not be deleted.")
      );
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea:not([disabled]), a[href]'
      )
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  const returnTo =
    typeof window === "undefined"
      ? "/docs"
      : `${window.location.pathname}${window.location.search}`;

  return (
    <div className="fixed inset-0 z-[100] bg-black/45" onMouseDown={onClose}>
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-assistant-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        onMouseDown={(event) => event.stopPropagation()}
        className="ml-auto flex h-full w-full max-w-xl flex-col border-l border-border bg-surface text-foreground shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <h2 id="docs-assistant-title" className="text-sm font-bold">
                SwiftPY documentation assistant
              </h2>
            </div>
            <p className="mt-1 truncate text-xs text-foreground-muted">
              {page?.title ?? "Current documentation page"}
              {version.version ? ` · ${version.version}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {conversationId && (
              <button
                type="button"
                onClick={() => void deleteConversation()}
                disabled={isLoading || isSending}
                aria-label="Delete conversation"
                title="Delete conversation"
                className="rounded-lg p-2 text-foreground-muted hover:bg-background-alt hover:text-foreground disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close assistant"
              className="rounded-lg p-2 text-foreground-muted hover:bg-background-alt hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5">
          {!isInitialized ? (
            <p role="status" className="text-sm text-foreground-muted">
              Checking your sign-in status…
            </p>
          ) : !isAuthenticated ? (
            <div className="rounded-xl border border-border bg-background-alt p-4">
              <p className="text-sm font-semibold">Sign in to use the assistant</p>
              <p className="mt-1 text-sm text-foreground-muted">
                Your page will be waiting here after sign-in. The assistant will
                not receive page content until you are authenticated.
              </p>
              <a
                href={`/auth/login?returnTo=${encodeURIComponent(returnTo)}`}
                className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
              >
                Sign in
              </a>
            </div>
          ) : null}

          {messages.map((message, index) => (
            <article
              key={message.id ?? `${message.role}-${index}`}
              className={`max-w-[95%] rounded-2xl px-4 py-3 ${
                message.role === "user"
                  ? "ml-auto bg-primary text-white"
                  : "mr-auto border border-border bg-background-alt"
              }`}
            >
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-75">
                {message.role === "assistant" ? (
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <MessageSquare className="h-3 w-3" aria-hidden="true" />
                )}
                {message.role === "assistant" ? "Assistant" : "You"}
              </div>
              {message.role === "assistant" ? (
                <div
                  className="published-content prose prose-sm max-w-none text-sm"
                  dangerouslySetInnerHTML={{
                    __html: renderAssistantMarkdown(message.content),
                  }}
                />
              ) : (
                <p className="whitespace-pre-wrap text-sm">{message.content}</p>
              )}
              {message.role === "assistant" && message.evidence_status && (
                <p className="mt-3 border-t border-border/70 pt-2 text-[11px] text-foreground-muted">
                  {message.evidence_status === "page_grounded"
                    ? "Page-grounded"
                    : message.evidence_status === "refused"
                      ? "Outside SwiftPY documentation scope"
                      : "Not established by this page"}
                </p>
              )}
              {message.role === "assistant" &&
                message.sources?.map((source) => (
                  <a
                    key={`${source.url}-${source.version}`}
                    href={source.url}
                    className="mt-2 block text-xs font-medium text-primary underline underline-offset-2"
                  >
                    {source.title} · {source.version}
                  </a>
                ))}
            </article>
          ))}

          {isLoading && (
            <p role="status" className="flex items-center gap-2 text-sm text-foreground-muted">
              <LoaderCircle
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Summarizing this page…
            </p>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-700 dark:text-red-300">
              <p>{error}</p>
              {!conversationId && isAuthenticated && page && group && (
                <button
                  type="button"
                  onClick={() => {
                    startedPageKeyRef.current = pageKey;
                    void startConversation();
                  }}
                  className="mt-2 font-semibold underline underline-offset-2"
                >
                  Retry summary
                </button>
              )}
            </div>
          )}
          {!conversationId &&
            !isLoading &&
            !error &&
            isAuthenticated &&
            page &&
            group && (
              <button
                type="button"
                onClick={() => {
                  startedPageKeyRef.current = pageKey;
                  void startConversation();
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-primary hover:bg-background-alt"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Start a new conversation
              </button>
            )}
        </div>

        {isAuthenticated && (
          <form
            className="border-t border-border bg-surface p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
          >
            <label htmlFor="docs-assistant-message" className="sr-only">
              Ask a question about this page
            </label>
            <div className="flex items-end gap-2">
              <textarea
                id="docs-assistant-message"
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                maxLength={4000}
                rows={2}
                placeholder="Ask about this page…"
                disabled={!conversationId || isLoading || isSending}
                className="min-h-12 flex-1 resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!conversationId || !draft.trim() || isLoading || isSending}
                aria-label="Send message"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSending ? (
                  <LoaderCircle
                    className="h-4 w-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="mt-1 text-right text-[11px] text-foreground-muted">
              {draft.length}/4000 · Enter to send, Shift+Enter for a new line
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
