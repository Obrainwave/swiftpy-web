export type CoverStyle = "routing" | "architecture" | "database" | "testing" | "performance";

export interface BlogAuthor {
  id?: number;
  name: string;
  title?: string;
  about?: string;
  image?: string | null;
  isVerified?: boolean;
  socials?: {
    github?: string | null;
    linkedin?: string | null;
    facebook?: string | null;
    twitter?: string | null;
    website?: string | null;
  };
}

export interface BlogPostTag {
  id: number;
  name: string;
  slug: string;
}

import type {
  PostCommentPolicy,
  PostVisibility,
  PublicBlogCommentDto,
  PublicSubscriptionOfferDto,
  PublicViewerSubscriptionDto,
} from "../types/blog.type";

export interface BlogPost {
  id?: number;
  slug: string;
  title: string;
  subtitle?: string | null;
  excerpt: string;
  category: string;
  tags: string[];
  tagItems?: BlogPostTag[];
  readingTime: string;
  coverStyle: CoverStyle;
  content: string;
  author: BlogAuthor;
  categorySlug?: string;
  thumbnail?: string | null;
  image?: string | null;
  publishedAt?: string | null;
  createdAt?: string;
  likesCount?: number;
  bookmarksCount?: number;
  commentsCount?: number;
  visibility?: PostVisibility;
  commentPolicy?: PostCommentPolicy;
  isLocked?: boolean;
  requiredTier?: "free" | "paid" | null;
  canComment?: boolean;
  comments?: PublicBlogCommentDto[];
  viewerSubscription?: PublicViewerSubscriptionDto | null;
  subscriptionOffer?: PublicSubscriptionOfferDto | null;
}

// Sample content keeps the public UI usable until a blog API is available.
const previewPosts: Omit<BlogPost, "author">[] = [
  {
    slug: "building-your-first-python-api",
    title: "Building your first Python API: a practical guide",
    excerpt: "A thoughtful starting point for turning an idea into a maintainable web API.",
    category: "Getting started",
    tags: ["Python", "API", "Getting started"],
    readingTime: "5 min read",
    coverStyle: "routing",
    content: `A good API starts with a clear idea of the problem it solves. Before writing routes, identify the people who will use it and the information they need.

## Start with a small contract

Choose one useful operation and define its inputs, response, and possible errors. Keeping that contract small makes it easier to test and change as you learn.

## Build in layers

Keep HTTP handling separate from application logic and data access. This gives each part a clear responsibility and makes the code easier to understand.

## Make feedback part of the process

Add a test for the expected response and another for invalid input. Once the first path works reliably, extend the API one use case at a time.`,
  },
  {
    slug: "organizing-a-python-web-project",
    title: "A simple way to organize a Python web project",
    excerpt: "Give routes, services, and data access a clear place to live.",
    category: "Architecture",
    tags: ["Python", "Architecture", "Project structure"],
    readingTime: "4 min read",
    coverStyle: "architecture",
    content: `Project structure should make it easy to find the code responsible for a behavior. Start with a small number of descriptive folders instead of adding layers before they are needed.

## Separate responsibilities

Let routes handle HTTP concerns, services express application behavior, and repositories deal with persistence. Keep dependencies explicit so each piece can be tested independently.

## Grow with the project

Revisit the structure as the application grows. A useful organization is one that helps the team make changes confidently, not one that follows a rigid template.`,
  },
  {
    slug: "designing-clear-api-routes",
    title: "Designing API routes that are easy to understand",
    excerpt: "Make the shape of your API predictable for the people using it.",
    category: "API design",
    tags: ["API", "Routing", "Design"],
    readingTime: "3 min read",
    coverStyle: "routing",
    content: `Consistent routes help API consumers understand what an endpoint does before reading its implementation.

## Name resources clearly

Use descriptive resource names and consistent URL patterns. Document which methods are supported and what a successful response looks like.

## Plan for errors

Validation errors should explain what needs to change. Consistent status codes and error shapes make clients easier to build and troubleshoot.`,
  },
  {
    slug: "database-migrations-with-confidence",
    title: "A practical approach to database migrations",
    excerpt: "Keep schema changes understandable, reviewable, and repeatable.",
    category: "Databases",
    tags: ["Databases", "Migrations", "Deployment"],
    readingTime: "4 min read",
    coverStyle: "database",
    content: `Migrations provide a shared history of database changes. Treat them as part of the application rather than a separate operational afterthought.

## Make changes deliberate

Keep each migration focused and review how it affects existing data. Test the migration against a representative database before applying it elsewhere.

## Think about deployment

Consider compatibility between old and new application versions during a rollout. Backups and a documented recovery plan are important when changes affect existing records.`,
  },
  {
    slug: "testing-your-web-application",
    title: "Building a useful test suite for your web application",
    excerpt: "Focus tests on the behavior that matters most to your users.",
    category: "Testing",
    tags: ["Testing", "Python", "Web development"],
    readingTime: "4 min read",
    coverStyle: "testing",
    content: `A useful test suite gives you confidence to change an application. Start with the important behavior at the boundary, then add focused tests for more complex logic.

## Cover important paths

Test successful requests, invalid input, and authorization failures. Choose assertions that describe the observable result rather than internal implementation details.

## Keep feedback fast

Run focused tests while developing and use broader checks before release. Reliable, readable tests are easier to maintain than a large collection of brittle ones.`,
  },
  {
    slug: "thinking-about-api-performance",
    title: "Where to start when improving API performance",
    excerpt: "Measure first, find the bottleneck, and make changes with confidence.",
    category: "Performance",
    tags: ["Performance", "API", "Monitoring"],
    readingTime: "3 min read",
    coverStyle: "performance",
    content: `Performance work is most effective when it starts with measurement. Establish a baseline for the endpoint and workload you want to improve.

## Find the bottleneck

Look at the time spent in application code, database queries, and external services. An improvement in one area may not help if another part of the request dominates the total time.

## Measure again

Make one targeted change and compare the results with your baseline. Keep correctness and operational complexity in mind alongside speed.`,
  },
  {
    slug: "handling-background-work",
    title: "When to move work into a background job",
    excerpt: "Keep request handling focused while making long-running work observable.",
    category: "Architecture",
    tags: ["Architecture", "Background jobs", "Queues"],
    readingTime: "4 min read",
    coverStyle: "architecture",
    content: `Some work does not need to finish before a request returns. Sending notifications and processing files are common examples of tasks that may be suitable for background processing.

## Design for retries

Background jobs can fail or run more than once. Where possible, make operations safe to retry and decide how failures will be reported.

## Keep work visible

Record useful status and error information so operators can identify failed jobs and understand what happened.`,
  },
  {
    slug: "working-with-database-queries",
    title: "Making database queries easier to maintain",
    excerpt: "Keep data access explicit as your application grows.",
    category: "Databases",
    tags: ["Databases", "Queries", "Performance"],
    readingTime: "3 min read",
    coverStyle: "database",
    content: `Clear data access code makes it easier to reason about how an application reads and writes information.

## Ask for what you need

Fetch the data required by the current use case and watch for repeated queries. Use indexes thoughtfully and verify their effect with your database's query tools.

## Keep boundaries clear

Gather related data access in a predictable place and test important queries against the database behavior your application relies on.`,
  },
  {
    slug: "writing-helpful-api-errors",
    title: "Writing API errors that help developers",
    excerpt: "Clear errors turn a failed request into an actionable next step.",
    category: "API design",
    tags: ["API", "Errors", "Design"],
    readingTime: "3 min read",
    coverStyle: "routing",
    content: `An error response is part of an API's user experience. It should make the problem understandable without exposing sensitive implementation details.

## Be consistent

Use a predictable response shape and appropriate HTTP status codes. For validation failures, identify the fields that need attention.

## Give an actionable message

Describe what the client can correct. Log diagnostic details on the server rather than returning internal stack traces to the caller.`,
  },
  {
    slug: "preparing-for-production",
    title: "A checklist for preparing a web app for production",
    excerpt: "A few operational questions to ask before opening the doors.",
    category: "Deployment",
    tags: ["Deployment", "Production", "Monitoring"],
    readingTime: "4 min read",
    coverStyle: "performance",
    content: `A production launch involves more than making an application available. Take time to review how it will be configured, monitored, and maintained.

## Review the essentials

Protect secrets, disable development-only settings, and verify that backups can be restored. Check that logs provide useful information without recording sensitive data.

## Plan for change

Document deployment and rollback steps. Establish basic health checks and monitoring so the team can respond when something goes wrong.`,
  },
  {
    slug: "a-better-code-review",
    title: "Making code reviews more useful for everyone",
    excerpt: "Small, focused changes lead to more constructive conversations.",
    category: "Workflow",
    tags: ["Workflow", "Code review", "Testing"],
    readingTime: "3 min read",
    coverStyle: "testing",
    content: `Code review is an opportunity to improve a change and share context. A clear description helps reviewers understand the problem and the intended result.

## Keep changes focused

Smaller changes are easier to review and test. Call out tradeoffs and include steps for verifying behavior when they are not obvious.

## Make feedback actionable

Explain the concern behind a suggestion and distinguish required fixes from optional ideas. The goal is a better outcome for the project and the people working on it.`,
  },
];

const previewAuthor: BlogAuthor = {
  name: "Preview author",
  title: "Python & web development",
  about: "Author details will be available when the blog is connected.",
};

export const blogPosts: BlogPost[] = previewPosts.map((post) => ({
  ...post,
  author: previewAuthor,
}));

export function getBlogPost(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}
