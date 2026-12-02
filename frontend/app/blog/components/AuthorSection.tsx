import Image from "next/image";
import { Globe, UserRound } from "lucide-react";
import { FacebookIcon, GithubIcon2, TwitterIcon } from "@/app/components/utils/Icons";
import type { BlogAuthor } from "../data/posts";

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96c0 .84.69 1.52 1.55 1.52h16.9c.86 0 1.55-.68 1.55-1.52V3.52c0-.84-.69-1.52-1.55-1.52ZM7.93 18.75H4.97V9.2h2.96v9.55ZM6.45 7.9a1.72 1.72 0 1 1 0-3.44 1.72 1.72 0 0 1 0 3.44Zm12.3 10.85h-2.96v-4.64c0-1.1-.02-2.52-1.54-2.52-1.54 0-1.77 1.2-1.77 2.44v4.72H9.52V9.2h2.84v1.3h.04a3.11 3.11 0 0 1 2.8-1.54c3 0 3.55 1.97 3.55 4.53v5.26Z" />
    </svg>
  );
}

export default function AuthorSection({ author }: { author: BlogAuthor }) {
  const socials = [
    { label: "GitHub", url: author.socials?.github, icon: GithubIcon2 },
    { label: "LinkedIn", url: author.socials?.linkedin, icon: LinkedInIcon },
    { label: "Facebook", url: author.socials?.facebook, icon: FacebookIcon },
    { label: "Twitter", url: author.socials?.twitter, icon: TwitterIcon },
    { label: "Website", url: author.socials?.website, icon: Globe },
  ].filter((social): social is typeof social & { url: string } => Boolean(social.url));

  return (
    <section aria-labelledby="author-heading" className="mt-10 rounded-xl border border-border bg-background-alt p-5 sm:p-6">
      <h2 id="author-heading" className="text-xl font-bold tracking-tight text-foreground">
        About the author
      </h2>
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start">
        {author.image ? (
          <Image
            src={author.image}
            alt={author.name}
            width={80}
            height={80}
            unoptimized
            className="h-20 w-20 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
            <UserRound className="h-10 w-10" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">{author.name}</h3>
          {author.title && <p className="mt-1 text-sm font-medium text-primary">{author.title}</p>}
          {author.about && <p className="mt-3 text-sm leading-relaxed text-foreground-muted">{author.about}</p>}
          {socials.length > 0 && (
            <ul aria-label={`${author.name} social links`} className="mt-4 flex flex-wrap gap-2">
              {socials.map(({ label, url, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${author.name}: ${label}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground-muted transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
