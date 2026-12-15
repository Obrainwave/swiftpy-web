"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { SearchBar } from "../components/utils/SearchBar";
import { ThemeToggle } from "../components/utils/ThemeToggle";
import useAuthStore from "../auth/stores/auth.store";
import { getPostLoginRedirectPath } from "../auth/utils/user";
import { Button } from "../components/utils/Button";
import { GradientButton } from "../components/utils/GradientButton";
import { GithubIcon, GithubIcon2, ArrowRightIcon, MenuIcon, XIcon } from "../components/utils/Icons";

const NAV_LINKS = [
  { label: "Docs", href: "/docs" },
  { label: "API Reference", href: "/api-reference" },
  { label: "Examples", href: "/code-examples" },
  // { label: "Community", href: "/community" },
  { label: "Blog", href: "/blog" },
];

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const isLinkActive = (href: string) =>
    pathname === href || pathname?.startsWith(`${href}/`);

  // Hide the global marketing header on dedicated auth, admin, and dashboard screens
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const dashboardHref =
    user && (user.is_admin || user.is_author)
      ? getPostLoginRedirectPath(user)
      : null;

  if (
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/author") ||
    pathname?.startsWith("/dashboard")
  ) {
    return null;
  }

  const isDocsPage = pathname?.startsWith("/docs");

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-background/85 border-b border-border/80 transition-colors">
      <div className={`${isDocsPage ? "max-w-full" : "max-w-7xl"} mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-4`}>
        {/* Left: Brand Logo */}
        <div className="flex items-center shrink-0">
          <Link href="/" className="flex items-center gap-2 group">
            <Image
              src="/logos/red-black.png"
              alt="SwiftPY"
              width={140}
              height={38}
              priority
              className="h-10 sm:h-12 w-auto object-contain dark:hidden"
            />
            <Image
              src="/logos/red-white.png"
              alt="SwiftPY"
              width={140}
              height={38}
              priority
              className="h-10 sm:h-12 w-auto object-contain hidden dark:block"
            />
          </Link>
        </div>

        {/* Center: Search Bar (desktop) */}
        <div className="hidden md:flex flex-1 max-w-sm lg:max-w-md mx-2">
          <SearchBar placeholder="Search documentation..." shortcut="Ctrl + K" />
        </div>

        {/* Right: Nav items, GitHub, Theme, CTA */}
        <div className="hidden lg:flex items-center gap-6">
          <nav className="flex items-center gap-6">
            {NAV_LINKS.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative py-1 text-xs lg:text-sm transition-colors ${active
                    ? "font-semibold text-primary"
                    : "font-medium text-foreground/80 hover:text-primary"
                    }`}
                >
                  <span>{link.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-gradient-to-r from-primary to-secondary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 pl-2 border-l border-border">
            <a
              href="https://github.com/obrainwave/swiftpy"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub Repository"
              className="p-2 rounded-full text-foreground/80 hover:text-foreground hover:bg-background-alt transition-colors"
            >
              <GithubIcon2 className="w-6 h-6" />
            </a>

            <ThemeToggle />

            {dashboardHref ? (
              <Button variant="ghost" size="sm" href={dashboardHref}>
                Dashboard
              </Button>
            ) : !isAuthenticated ? (
              <Button variant="ghost" size="sm" href="/auth/login">
                Sign In
              </Button>
            ) : null}
            <GradientButton
              size="sm"
              href="/docs/quick-start"
              rightIcon={<ArrowRightIcon className="w-3.5 h-3.5" />}
              className="ml-1"
            >
              Get Started
            </GradientButton>
          </div>
        </div>

        {/* Mobile controls */}
        <div className="flex lg:hidden items-center gap-2">
          <ThemeToggle />
          <a
            href="https://github.com/obrainwave/swiftpy"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub Repository"
            className="p-2 rounded-full text-foreground/80 hover:text-foreground hover:bg-background-alt transition-colors"
          >
            <GithubIcon2 className="w-6 h-6" />
          </a>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-foreground hover:bg-background-alt"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <XIcon className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer/Dropdown */}
      {mobileMenuOpen && (
        <div className="lg:hidden px-4 pt-3 pb-6 border-b border-border bg-surface/95 backdrop-blur-md animate-fadeIn">
          <div className="mb-4">
            <SearchBar placeholder="Search documentation..." shortcut="" />
          </div>
          <nav className="flex flex-col gap-2">
            {NAV_LINKS.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-lg px-3 py-2 text-sm transition-colors ${active
                    ? "bg-gradient-to-r from-primary/[0.12] via-secondary/[0.06] to-transparent font-semibold text-primary"
                    : "font-medium text-foreground/80 hover:bg-background-alt hover:text-primary"
                    }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-gradient-to-b from-primary to-secondary"
                    />
                  )}
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-foreground/80 hover:text-foreground"
            >
              <GithubIcon className="w-5 h-5" />
              <span>GitHub</span>
            </a>
            {dashboardHref ? (
              <Button
                variant="outline"
                size="sm"
                href={dashboardHref}
                fullWidth
                onClick={() => setMobileMenuOpen(false)}
              >
                Dashboard
              </Button>
            ) : !isAuthenticated ? (
              <Button
                variant="outline"
                size="sm"
                href="/auth/login"
                fullWidth
                onClick={() => setMobileMenuOpen(false)}
              >
                Sign In
              </Button>
            ) : null}
            <GradientButton
              size="sm"
              href="/guide"
              rightIcon={<ArrowRightIcon className="w-3.5 h-3.5" />}
              fullWidth
              onClick={() => setMobileMenuOpen(false)}
            >
              Get Started
            </GradientButton>
          </div>
        </div>
      )}
    </header>
  );
}

export default Header;
