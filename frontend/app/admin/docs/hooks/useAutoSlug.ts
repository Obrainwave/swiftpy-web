import { useState } from "react";
import { slugify } from "@/lib/utils";

/** Keep a form title/name field and derived slug in sync until the slug is customized. */
export function useAutoSlug(initialSource = "", initialSlug = "") {
  const [source, setSource] = useState(initialSource);
  const [slug, setSlug] = useState(initialSlug);
  const [manuallyEdited, setManuallyEdited] = useState(
    Boolean(initialSlug && initialSlug !== slugify(initialSource))
  );

  const reset = (initialSource = "", initialSlug = "") => {
    setSource(initialSource);
    setSlug(initialSlug);
    setManuallyEdited(
      Boolean(initialSlug && initialSlug !== slugify(initialSource))
    );
  };

  const handleSourceChange = (nextSource: string) => {
    setSource(nextSource);
    if (!manuallyEdited) {
      setSlug(slugify(nextSource));
    }
  };

  const handleSlugChange = (nextSlug: string) => {
    setSlug(nextSlug);
    setManuallyEdited(nextSlug.trim().length > 0);
  };

  return {
    source,
    slug,
    reset,
    handleSourceChange,
    handleSlugChange,
  };
}
