"use client";

import { useState } from "react";
import { resolvePublicStorageUrl } from "@/lib/docs/group-icons";
import type { CoverStyle } from "../data/posts";
import PostCover from "./PostCover";

export default function BlogImage({
  src,
  alt,
  style = "routing",
  featured = false,
  compact = false,
}: {
  src?: string | null;
  alt: string;
  style?: CoverStyle;
  featured?: boolean;
  compact?: boolean;
}) {
  const url = resolvePublicStorageUrl(src);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!url || failedUrl === url) {
    return <PostCover style={style} featured={featured} compact={compact} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={alt} onError={() => setFailedUrl(url)} className="h-full w-full object-cover" />
  );
}
