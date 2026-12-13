"use client";

import DocContentForm from "../../components/DocContentForm";
import { DocsError } from "../../../components/DocsUi";
import { useDocContent } from "../../../hooks";

export default function EditContentClient({ id }: { id: number }) {
  const { data: content, isLoading, error } = useDocContent(id);

  if (isLoading) {
    return (
      <p
        role="status"
        className="py-12 text-center text-sm text-foreground-muted"
      >
        Loading documentation content...
      </p>
    );
  }

  if (error || !content) {
    return (
      <DocsError
        error={error}
        fallback="Could not load this documentation content."
      />
    );
  }

  return (
    <DocContentForm
      key={content.id}
      mode="edit"
      initialContent={content}
    />
  );
}
