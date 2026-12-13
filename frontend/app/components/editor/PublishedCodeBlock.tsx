"use client";

import React, { useState } from "react";
import { Terminal } from "lucide-react";
import { CheckIcon, CopyIcon } from "@/app/components/utils/Icons";

export interface PublishedCodeSnippet {
  language: string;
  label?: string;
  code: string;
}

interface PublishedCodeBlockProps {
  snippet: PublishedCodeSnippet;
  className?: string;
}

const PYTHON_PURPLE_KEYWORDS = new Set([
  "from",
  "import",
  "return",
  "if",
  "elif",
  "else",
  "for",
  "while",
  "in",
  "not",
  "and",
  "or",
  "as",
  "with",
  "try",
  "except",
  "raise",
  "pass",
  "None",
  "True",
  "False",
]);

const PYTHON_PRIMARY_KEYWORDS = new Set(["async", "await", "def", "class"]);

function PythonLogoIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M11.91 2C7.07 2 7.37 4.1 7.37 4.1V6.28H12.02V6.93H5.53C5.53 6.93 2.4 6.57 2.4 11.49C2.4 16.41 5.13 16.24 5.13 16.24H6.76V13.94C6.76 13.94 6.67 11.21 9.45 11.21H14.07C14.07 11.21 16.65 11.25 16.65 8.71V4.54C16.65 4.54 17.04 2 11.91 2ZM9.34 3.45C9.8 3.45 10.17 3.82 10.17 4.28C10.17 4.74 9.8 5.11 9.34 5.11C8.88 5.11 8.51 4.74 8.51 4.28C8.51 3.82 8.88 3.45 9.34 3.45Z"
        fill="#3776AB"
      />
      <path
        d="M12.09 22C16.93 22 16.63 19.9 16.63 19.9V17.72H11.98V17.07H18.47C18.47 17.07 21.6 17.43 21.6 12.51C21.6 7.59 18.87 7.76 18.87 7.76H17.24V10.06C17.24 10.06 17.33 12.79 14.55 12.79H9.93C9.93 12.79 7.35 12.75 7.35 15.29V19.46C7.35 19.46 6.96 22 12.09 22ZM14.66 20.55C14.2 20.55 13.83 20.18 13.83 19.72C13.83 19.26 14.2 18.89 14.66 18.89C15.12 18.89 15.49 19.26 15.49 19.72C15.49 20.18 15.12 20.55 14.66 20.55Z"
        fill="#FFD43B"
      />
    </svg>
  );
}

const PYTHON_TOKEN_REGEX =
  /(#.*$)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(@[A-Za-z_][\w.]*)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/gm;

function renderHighlightedPythonLine(line: string, lineIndex: number) {
  if (!line) {
    return <div key={lineIndex} className="h-[1.65em]" />;
  }

  const tokens: React.ReactNode[] = [];
  let lastIndex = 0;
  let prevIdentifier: string | null = null;
  let match: RegExpExecArray | null;

  PYTHON_TOKEN_REGEX.lastIndex = 0;
  while ((match = PYTHON_TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }

    const [full, comment, str, decorator, number, word] = match;

    if (comment) {
      tokens.push(
        <span key={match.index} className="italic text-foreground-muted">
          {comment}
        </span>,
      );
    } else if (str) {
      tokens.push(
        <span
          key={match.index}
          className="text-emerald-600 dark:text-emerald-400"
        >
          {str}
        </span>,
      );
    } else if (decorator) {
      tokens.push(
        <span key={match.index} className="font-medium text-secondary">
          {decorator}
        </span>,
      );
    } else if (number) {
      tokens.push(
        <span
          key={match.index}
          className="text-amber-600 dark:text-amber-400"
        >
          {number}
        </span>,
      );
    } else if (word) {
      let tokenClass = "text-foreground";
      if (PYTHON_PURPLE_KEYWORDS.has(word)) {
        tokenClass = "font-medium text-violet-600 dark:text-violet-400";
      } else if (PYTHON_PRIMARY_KEYWORDS.has(word)) {
        tokenClass = "font-semibold text-primary dark:text-rose-400";
      } else if (
        prevIdentifier === "def" ||
        prevIdentifier === "class" ||
        prevIdentifier === "import" ||
        /^[A-Z]/.test(word)
      ) {
        tokenClass = "font-medium text-sky-600 dark:text-sky-400";
      }
      tokens.push(
        <span key={match.index} className={tokenClass}>
          {word}
        </span>,
      );
      prevIdentifier = word;
    } else {
      tokens.push(full);
    }

    lastIndex = PYTHON_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }

  return (
    <div key={lineIndex} className="whitespace-pre">
      {tokens}
    </div>
  );
}

export function PublishedCodeBlock({
  snippet,
  className = "",
}: PublishedCodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard write unavailable
    }
  };

  const lines = snippet.code.split("\n");
  const normalizedLang = snippet.language.toLowerCase();
  const isPython = normalizedLang === "python" || normalizedLang === "py";

  return (
    <div
      className={`w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-border bg-surface shadow-2xs ${className}`}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-border bg-background-alt/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          {isPython ? (
            <PythonLogoIcon />
          ) : (
            <Terminal className="h-4 w-4 text-foreground-muted" />
          )}
          <span className="text-xs font-semibold text-foreground">
            {snippet.label ?? snippet.language}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code to clipboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-foreground-muted shadow-2xs transition-colors hover:border-foreground/25 hover:text-foreground cursor-pointer"
        >
          {copied ? (
            <>
              <CheckIcon className="h-3.5 w-3.5 text-accent" />
              <span className="text-accent">Copied</span>
            </>
          ) : (
            <>
              <CopyIcon className="h-3.5 w-3.5" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>

      {/* Code Body */}
      <pre className="w-full max-w-full overflow-x-auto bg-surface p-4 sm:p-5 font-mono text-[13px] sm:text-[13.5px] leading-[1.7] text-foreground">
        <code>
          {isPython
            ? lines.map((line, idx) => renderHighlightedPythonLine(line, idx))
            : lines.map((line, idx) => (
                <div key={idx} className="whitespace-pre">
                  {line.startsWith("#") ? (
                    <span className="italic text-foreground-muted">{line}</span>
                  ) : (
                    line || " "
                  )}
                </div>
              ))}
        </code>
      </pre>
    </div>
  );
}
