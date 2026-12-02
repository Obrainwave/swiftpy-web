import Link from "next/link";
import type { BlogPost } from "../data/posts";
import BlogImage from "./BlogImage";

export default function PostCard({ post }: { post: BlogPost }) {
  return (
    <article className="group min-w-0">
      <Link href={`/blog/${encodeURIComponent(post.slug)}`} className="block h-full">
        <div className="aspect-[16/10] overflow-hidden rounded-xl border border-border">
          <div className="h-full transition-transform duration-300 group-hover:scale-105">
            <BlogImage src={post.thumbnail} alt="" style={post.coverStyle} />
          </div>
        </div>
        <div className="pt-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-foreground-muted">
            <span className="font-semibold text-primary">{post.category}</span>
            {post.readingTime && <>
              <span aria-hidden="true">·</span>
              <span>{post.readingTime}</span>
            </>}
          </div>
          <h3 className="mt-2 text-base font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary">
            {post.title}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground-muted">
            {post.excerpt}
          </p>
        </div>
      </Link>
    </article>
  );
}
