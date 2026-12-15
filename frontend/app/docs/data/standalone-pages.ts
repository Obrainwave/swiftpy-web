import type { DocPageData, StandaloneDocSlug } from "../types/docs.type";

export const STANDALONE_DOC_PAGES: Record<StandaloneDocSlug, DocPageData> = {
  "meet-swiftpy": {
    id: "meet-swiftpy",
    slug: "meet-swiftpy",
    groupSlug: "",
    groupName: "Documentation",
    title: "Meet SwiftPY",
    heroBadge: "Getting Started",
    heroTitle: "Meet SwiftPY",
    heroDescription:
      "A new-generation Python framework purpose-built for the modern API and AI economy; uniting FastAPI-grade async routing, an expressive Active Record ORM, and a native AI & RAG stack in one coherent framework.",
    heroImage: "/images/meet-swiftpy.webp",
    introHeading: "Stop Assembling Your Backend From Scratch",
    introBody:
      "Building a modern Python API today usually means spending your first week playing systems integrator: pairing an async web framework with a verbose data-mapper ORM, bolting on a separate migration tool, wiring up queues and caching by hand, and then duct-taping an external AI orchestration library on top. SwiftPY eliminates that glue-code tax. It brings three capabilities that exist separately across Python today together for the first time designed from day one to share one async runtime, one dependency injection container, and one mental model.",
    codeSnippet: {
      language: "python",
      label: "main.py",
      code: `from swiftpy import Application, Response, json_response
from swiftpy.database.orm import BelongsTo, Model


class Article(Model):
    __table__ = "articles"
    __fillable__ = ["title", "slug", "is_published", "author_id"]

    id: int
    title: str
    slug: str
    is_published: bool
    author_id: int

    author = BelongsTo("User", foreign_key="author_id")


app = Application()


@app.get("/articles/{slug}")
async def show_article(slug: str) -> Response:
    article = (
        await Article.where("is_published", True)
        .with_("author")
        .where("slug", slug)
        .first()
    )
    return json_response({"article": article})`,
    },
    featuresHeading: "Three Capabilities. One Coherent Framework.",
    features: [
      {
        icon: "zap",
        title: "FastAPI-Grade DX",
        description:
          "Type-driven request validation, automatic OpenAPI generation, and async-first routing built from scratch on ASGI rather than layered on Starlette.",
      },
      {
        icon: "puzzle",
        title: "Active Record ORM",
        description:
          "An expressive, async Active Record ORM with a fluent query builder, clean relationships, and first-class migrations without session boilerplate.",
      },
      {
        icon: "rocket",
        title: "First-Class AI Stack",
        description:
          "LLM clients, streaming, embeddings, vector stores, RAG pipelines, tool calling, and agent loops are native framework citizens not a layer bolted on top.",
      },
      {
        icon: "shield",
        title: "Production Batteries Included",
        description:
          "Task-scoped DI, JWT & API key auth, Redis cache, queues, pub/sub events, WebSockets, CLI scaffolding, and an auto-generated admin panel.",
      },
    ],
    sections: [
      {
        id: "the-problem",
        title: "Why SwiftPY Exists",
        description:
          "Python won the AI revolution, yet Python backend developers still pay a steep integration tax on every project. Each layer works in isolation, forcing teams to stitch together incompatible abstractions before shipping a single product feature.",
        callout: {
          label: "Our Mission",
          text: "Give Python developers expressive Active Record ORM fluency and a native AI stack without ever leaving the async, type-driven world FastAPI already made comfortable.",
        },
        table: {
          headers: ["Problem", "Impact on Engineering Teams"],
          rows: [
            [
              "FastAPI has no opinion on the ORM",
              "Developers hand-pick SQLAlchemy, Tortoise, or Piccolo and wire migrations separately on every project.",
            ],
            [
              "SQLAlchemy's data mapper pattern is verbose",
              "Simple CRUD requires session and unit-of-work boilerplate that an Active Record style avoids entirely.",
            ],
            [
              "No mainstream Python framework ships with AI tooling",
              "Teams assemble LangChain, LlamaIndex, or raw provider SDKs on top of an unrelated web framework.",
            ],
            [
              "Vector store integration is always a separate package",
              "Every project reinvents the adapter layer for pgvector, Qdrant, or Pinecone from scratch.",
            ],
            [
              "AI features and the ORM live in different mental models",
              "Embedding a database column or querying by semantic similarity requires stitching two unrelated libraries together.",
            ],
          ],
        },
        children: [
          {
            id: "vision",
            title: "Where SwiftPY Is Headed",
            description:
              "SwiftPY is designed to become the framework of choice for developers building AI-powered APIs in Python combining type-driven request handling, a fluent Active Record ORM, and a first-class AI and RAG stack in a single, coherent system with no assembly required.",
          },
        ],
      },
      {
        id: "what-ships-in-the-box",
        title: "Everything Built In — Zero Glue Code",
        description:
          "Every subsystem in SwiftPY is designed to work together out of the box, sharing the same configuration layer, async event loop, and task-scoped dependency container.",
        children: [
          {
            id: "http-and-core",
            title: "Async HTTP, Routing & Real-Time",
            description:
              "A lean, native ASGI core built specifically for async Python, served by uvicorn and engineered for speed and clarity.",
            bullets: [
              {
                title: "Native ASGI Interface",
                text: "Runs directly on uvicorn (SwiftPY focuses on the framework, not reimplementing the ASGI server).",
              },
              {
                title: "Decorator-Based Routing",
                text: "Clean route groups with typed path and query parameter binding and automatic validation from function signatures.",
              },
              {
                title: "Task-Scoped DI Container",
                text: "Automatic dependency resolution isolated per request via contextvars.",
              },
              {
                title: "Async Middleware Pipeline",
                text: "Composable async middleware able to inspect, enrich, or short-circuit requests and responses.",
              },
              {
                title: "First-Class WebSockets",
                text: "Built-in ASGI WebSocket handling for live updates, chat, and streaming interfaces.",
              },
            ],
          },
          {
            id: "data-and-orm",
            title: "Database, Active Record ORM & Admin",
            description:
              "Spend your time modeling your domain instead of wrestling with session lifecycles and manual boilerplate.",
            bullets: [
              {
                title: "Async PostgreSQL Connection Pool",
                text: "High-throughput non-blocking connection pooling configured out of the box.",
              },
              {
                title: "Fluent Async Query Builder",
                text: "Composable, expressive SQL generation with full async/await support.",
              },
              {
                title: "Active Record ORM & Relationships",
                text: "Clean model classes with eager loading and expressive relationships built directly on top of the Query Builder.",
              },
              {
                title: "Schema Builder & Migrations",
                text: "First-class migration system with a Python schema builder and integrated CLI runner.",
              },
              {
                title: "Auto-Generated Admin Panel",
                text: "Inspect and manage records immediately with an admin interface derived directly from your ORM models.",
              },
            ],
          },
          {
            id: "platform-primitives",
            title: "Auth, Queues, Events, Cache & CLI",
            description:
              "All the production primitives real applications need on day one, unified under one predictable API.",
            bullets: [
              {
                title: "Built-In Authentication",
                text: "JWT and API key authentication with token lifecycle management ready out of the box.",
              },
              {
                title: "Type-Driven Validation Engine",
                text: "Request payloads and parameters validated automatically from Python type annotations.",
              },
              {
                title: "Queues & Background Workers",
                text: "Async job dispatch and dedicated worker processing for emails, embeddings, and long-running tasks.",
              },
              {
                title: "Events & Redis Caching",
                text: "In-process and Redis-backed pub/sub events alongside a pluggable Redis cache driver.",
              },
              {
                title: "Developer CLI & Testing",
                text: "Integrated CLI for the dev server, code scaffolding, migrations, and test runners including an AI mock layer for deterministic tests.",
              },
            ],
          },
          {
            id: "native-ai-stack",
            title: "First-Class Native AI & RAG Stack",
            description:
              "AI isn't an afterthought in SwiftPY — it lives in the same DI container, shares the same models, and obeys the same observability and testing rules as the rest of your app.",
            bullets: [
              {
                title: "LLM Clients & Streaming Engine",
                text: "Unified async interfaces for leading model providers with token-by-token streaming built in.",
              },
              {
                title: "Embeddings & Vector Store Adapters",
                text: "First-class adapters for pgvector, Qdrant, and Pinecone without writing custom integration wrappers.",
              },
              {
                title: "RAG Pipeline Builder",
                text: "Compose ingestion, chunking, retrieval, and grounded generation directly beside your ORM models.",
              },
              {
                title: "Tool Calling & Agent Loops",
                text: "Structured tool definitions and an autonomous agent loop integrated with your application services.",
              },
              {
                title: "Prompt Management & Observability",
                text: "Versioned prompt management plus built-in AI tracing, token accounting, and cost tracking.",
              },
            ],
          },
        ],
      },
      {
        id: "who-it-is-for",
        title: "Who SwiftPY Is Built For",
        description:
          "Whether you are tired of wiring five libraries together or launching an AI-native product under tight deadlines, SwiftPY meets you where you work.",
        table: {
          headers: [
            "Developer Profile",
            "Where They Are Today",
            "What SwiftPY Unlocks",
          ],
          rows: [
            [
              "API-First Python Developer",
              "Builds REST APIs, knows FastAPI well, and is frustrated with stitching SQLAlchemy and Alembic together.",
              "One framework, one Active Record ORM, and one cohesive migration story.",
            ],
            [
              "AI Feature Developer",
              "Adding LLM features to a Python backend using raw provider SDKs or heavy external orchestration chains.",
              "Clean AI primitives that share the same DI container, auth, and models as the rest of the app.",
            ],
            [
              "Full-Stack Active Record Developer Moving to Python",
              "Used to fluent Active Record ORMs and batteries-included workflows, moving to Python for AI or team alignment.",
              "A familiar, expressive ORM and full-stack developer experience in a modern async Python runtime.",
            ],
            [
              "Startup or Product Team",
              "Needs to ship an AI product quickly with Python as the team's default language.",
              "The complete stack in one framework: API, ORM, AI, background jobs, and admin panel for rapid iteration.",
            ],
          ],
        },
      },
      {
        id: "architecture",
        title: "Architecture Overview",
        description:
          "Under the hood, SwiftPY is intentionally layered so every capability remains modular, testable, and fast while feeling completely seamless at the surface.",
        children: [
          {
            id: "three-layer-architecture",
            title: "Three Distinct Layers",
            description:
              "Each layer builds cleanly on the one beneath it, separating core ASGI execution from application services and native AI capabilities.",
            table: {
              headers: ["Layer", "Core Components"],
              rows: [
                [
                  "Core Layer",
                  "ASGI Application Interface, Router, DI Container, Task Context Manager, Bootstrap",
                ],
                [
                  "Framework Layer",
                  "Middleware Pipeline, Request & Response, Connection Pool, Query Builder, Active Record ORM, Migrations, Auth, Validation, Cache, Queues, Events, WebSockets, Config, CLI",
                ],
                [
                  "AI Module",
                  "LLM Clients, Streaming Engine, Embeddings, Vector Store Adapters, RAG Pipeline, Tool Calling, Agent Loop, Prompt Manager, Observability, Admin Panel",
                ],
              ],
            },
          },
          {
            id: "request-lifecycle",
            title: "Request Lifecycle",
            description:
              "Every incoming HTTP request follows a deterministic, non-blocking lifecycle inside the ASGI application:",
            steps: [
              {
                title: "ASGI Connection Hand-Off",
                description:
                  "uvicorn accepts the TCP connection and invokes the SwiftPY ASGI application with a fresh scope, receive, and send triple.",
              },
              {
                title: "Request & Task Context Creation",
                description:
                  "A typed Request object is constructed and bound to a fresh, isolated asyncio task context.",
              },
              {
                title: "Route Resolution & Parameter Binding",
                description:
                  "The router matches the route and handler, extracting and validating typed path and query parameters.",
              },
              {
                title: "Async Middleware Pipeline",
                description:
                  "Each registered middleware executes in order, able to inspect, augment, or replace the request and response.",
              },
              {
                title: "DI Resolution & Handler Execution",
                description:
                  "The DI container resolves scoped and singleton dependencies for the handler; awaited I/O yields control back to the event loop.",
              },
              {
                title: "Response Serialization & Teardown",
                description:
                  "The response is serialized and sent over ASGI, and the task context is cleanly discarded when the request completes.",
              },
            ],
          },
          {
            id: "concurrency-isolation",
            title: "Concurrency Safety & Task Context Isolation",
            description:
              "All framework internals — Request, Auth, database connections, and scoped DI container bindings rely on Python's native contextvars machinery automatically. You interact with clean, function-level APIs without ever touching a ContextVar manually. One rule to keep in mind: contextvars propagate automatically across awaited calls and asyncio.create_task(), whereas any new task that needs an explicitly copied context must use contextvars.copy_context() or it will start with an empty context.",
            callout: {
              label: "Key Concurrency Invariant",
              text: "No two concurrent requests share mutable state. All per-request data lives in a contextvars.ContextVar bound to the current asyncio task never in a module-level global or class-level static attribute.",
            },
          },
        ],
      },
      {
        id: "next-steps",
        title: "Ready to Experience SwiftPY?",
        description:
          "You can go from an empty folder to a running async SwiftPY application in less than two minutes.",
        cta: {
          title: "Build your first SwiftPY app in 2 minutes",
          description:
            "Follow the Quick Start guide to install SwiftPY, create your first async endpoint, and run it locally with uvicorn, then dive into the sidebar guides and API reference.",
          primaryLabel: "Go to Quick Start",
          primaryHref: "/docs/quick-start",
          secondaryLabel: "Browse API Reference",
          secondaryHref: "/api-reference",
        },
      },
    ],
    toc: [
      { id: "introduction", label: "Why SwiftPY" },
      {
        id: "the-problem",
        label: "The Problem & Mission",
        children: [{ id: "vision", label: "Vision" }],
      },
      {
        id: "what-ships-in-the-box",
        label: "What Ships Built In",
        children: [
          { id: "http-and-core", label: "HTTP, Routing & Real-Time" },
          { id: "data-and-orm", label: "Database, ORM & Admin" },
          { id: "platform-primitives", label: "Auth, Queues & CLI" },
          { id: "native-ai-stack", label: "Native AI & RAG Stack" },
        ],
      },
      { id: "who-it-is-for", label: "Who It's Built For" },
      {
        id: "architecture",
        label: "Architecture Overview",
        children: [
          { id: "three-layer-architecture", label: "Three-Layer Architecture" },
          { id: "request-lifecycle", label: "Request Lifecycle" },
          { id: "concurrency-isolation", label: "Concurrency Isolation" },
        ],
      },
      { id: "next-steps", label: "Next Steps" },
    ],
  },
  "quick-start": {
    id: "quick-start",
    slug: "quick-start",
    groupSlug: "",
    groupName: "Documentation",
    title: "Quick Start",
    heroBadge: "Getting Started",
    heroTitle: "Quick Start",
    heroDescription:
      "Go from an empty folder to a running SwiftPY API in under 2 minutes — no database or Redis setup required to run your first endpoints.",
    heroImage: "/images/quick-start.webp",
    introHeading: "1. Create a Virtual Environment",
    introBody:
      "SwiftPY requires Python 3.12 or newer. Confirm your Python version and create an isolated virtual environment for your workspace.",
    codeSnippet: {
      language: "bash",
      label: "Terminal",
      code: `python --version   # Requires Python 3.12+
python -m venv .venv`,
    },
    features: [],
    sections: [
      {
        id: "activate-the-environment",
        title: "2. Activate the Virtual Environment",
        description:
          "Activate .venv using the command for your operating system so pip and the swiftpy CLI install into the isolated environment.",
        children: [
          {
            id: "activate-unix",
            title: "macOS and Linux",
            description: "Run this in bash or zsh:",
            code: {
              language: "bash",
              label: "Terminal",
              code: "source .venv/bin/activate",
            },
          },
          {
            id: "activate-windows",
            title: "Windows PowerShell",
            description: "Run this in PowerShell:",
            code: {
              language: "powershell",
              label: "PowerShell",
              code: ".\\.venv\\Scripts\\Activate.ps1",
            },
          },
        ],
      },
      {
        id: "install-swiftpy",
        title: "3. Install SwiftPY",
        description:
          "Install the SwiftPY framework package. This automatically includes the swiftpy CLI and uvicorn ASGI server — nothing else to install.",
        code: {
          language: "bash",
          label: "Terminal",
          code: `python -m pip install swiftpy-framework
swiftpy --version`,
        },
      },
      {
        id: "create-a-project",
        title: "4. Scaffold a New Project",
        description:
          "Use swiftpy new to generate a complete project with an entry point, API router, configuration files, and an auto-generated APP_KEY in .env. Project names may contain letters, numbers, dashes, or underscores.",
        code: {
          language: "bash",
          label: "Terminal",
          code: `swiftpy new my-app
cd my-app`,
        },
        table: {
          headers: ["Path", "Purpose"],
          rows: [
            ["main.py", "Creates the ASGI Application and mounts your routers under /api."],
            ["routes/api.py", "Defines API endpoints (includes GET /api/health out of the box)."],
            ["app/", "Controllers, models, services, repositories, middleware, and AI modules."],
            ["config/ & .env", "Environment-driven configuration for server, DB, Redis, auth, and AI."],
            ["database/", "Schema migrations and database seeders."],
          ],
        },
      },
      {
        id: "run-the-server",
        title: "5. Start the Development Server",
        description:
          "Boot the ASGI server with live reload enabled. By default, SwiftPY listens on http://127.0.0.1:8000.",
        code: {
          language: "bash",
          label: "Terminal",
          code: "swiftpy start --reload",
        },
        callout: {
          label: "Zero Infrastructure Needed Yet",
          text: "Open http://127.0.0.1:8000/ or http://127.0.0.1:8000/api/health in your browser — both respond with JSON immediately. You only need PostgreSQL or Redis once you start using migrations, ORM models, caching, or queues.",
        },
        children: [
          {
            id: "verify-endpoints",
            title: "Verify Your Running API",
            description: "In a second terminal (or your browser), test the built-in health endpoint:",
            code: {
              language: "bash",
              label: "Terminal",
              code: `curl http://127.0.0.1:8000/api/health
# {"status": "ok", "app": "SwiftPY"}`,
            },
          },
        ],
      },
      {
        id: "add-first-endpoint",
        title: "6. Add Your First Endpoint",
        description:
          "Open routes/api.py (already mounted at /api in main.py) and add a typed async route. Save the file — the dev server reloads automatically.",
        code: {
          language: "python",
          label: "routes/api.py",
          code: `@router.get("/greet/{name}")
async def greet(name: str, request: Request) -> Response:
    role = request.query_params.get("role", "developer")
    return json_response({"message": f"Hello, {name}!", "role": role})`,
        },
        children: [
          {
            id: "test-first-endpoint",
            title: "Test the Endpoint",
            description: "Request your new route with a path parameter and query string:",
            code: {
              language: "bash",
              label: "Terminal",
              code: `curl "http://127.0.0.1:8000/api/greet/Ada?role=engineer"
# {"message": "Hello, Ada!", "role": "engineer"}`,
            },
          },
        ],
      },
      {
        id: "next-steps",
        title: "Next Steps",
        description:
          "When you are ready to build real features, configure PostgreSQL and Redis in .env (or run docker compose up -d inside your project) and use the built-in CLI generators:",
        table: {
          headers: ["Command", "What It Does"],
          rows: [
            ["swiftpy make:model Post", "Generate an Active Record model class."],
            ["swiftpy make:migration create_posts_table", "Create a new database schema migration."],
            ["swiftpy migrate", "Run all pending database migrations."],
            ["swiftpy make:controller PostController", "Scaffold a new HTTP controller."],
            ["swiftpy queue:work", "Start the background queue worker process."],
          ],
        },
        cta: {
          title: "Ready to go deeper?",
          description:
            "Explore the sidebar guides to learn routing, Active Record models, migrations, authentication, and native AI pipelines — or browse the full API reference.",
          primaryLabel: "Browse API Reference",
          primaryHref: "/api-reference",
          secondaryLabel: "Read Meet SwiftPY",
          secondaryHref: "/docs/meet-swiftpy",
        },
      },
    ],
    toc: [
      { id: "introduction", label: "1. Virtual Environment" },
      {
        id: "activate-the-environment",
        label: "2. Activate Environment",
        children: [
          { id: "activate-unix", label: "macOS and Linux" },
          { id: "activate-windows", label: "Windows PowerShell" },
        ],
      },
      { id: "install-swiftpy", label: "3. Install SwiftPY" },
      { id: "create-a-project", label: "4. Scaffold a Project" },
      {
        id: "run-the-server",
        label: "5. Start the Server",
        children: [{ id: "verify-endpoints", label: "Verify Your API" }],
      },
      {
        id: "add-first-endpoint",
        label: "6. First Endpoint",
        children: [{ id: "test-first-endpoint", label: "Test the Endpoint" }],
      },
      { id: "next-steps", label: "Next Steps" },
    ],
  },
};
