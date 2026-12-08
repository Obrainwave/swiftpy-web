# backend

A high-performance Python ASGI backend powered by the [SwiftPY](https://github.com/swiftpy/swiftpy) framework.

## Prerequisites

- Python >= 3.12
- PostgreSQL 16 (with `pgvector` extension if using AI vector stores)
- Redis 7

## Getting Started

1. Install dependencies using `uv` (recommended) or `pip`:
   ```bash
   uv sync
   source .venv/bin/activate
   ```
   Or with standard `venv` + `pip`:
   ```bash
   python -m venv .venv
   source .venv/bin/activate
   pip install -e .
   ```

2. Environment configuration:
   The `.env` file has been automatically initialized with a secure `APP_KEY`.
   Update database and Redis credentials in `.env` if needed.

3. Run outstanding database migrations:
   ```bash
   swiftpy migrate
   ```
   The documentation group subtitle field requires the subtitle migration.

4. Create symbolic link for public storage files:
   ```bash
   swiftpy storage:link
   ```

5. Start the development server with live reload:
   ```bash
   swiftpy start --reload
   ```

## Development & CLI Commands

- `swiftpy make:model <Name> -m`: Create model and migration
- `swiftpy make:controller <Name>`: Create an HTTP controller
- `swiftpy make:service <Name>`: Create a domain service
- `swiftpy make:repository <Name>`: Create a data repository
- `swiftpy make:schema <Name>`: Create an input/output schema
- `swiftpy make:seeder <Name>`: Create a database seeder
- `swiftpy db:seed`: Seed the database
- `swiftpy queue:work`: Start background queue worker

## Docker deployment

The local development Compose file and Dockerfile are local-only; the
production configuration is `docker-compose.prod.yml` and `Dockerfile.prod`.
Before production deployment, follow the server guide for secret configuration,
database-role bootstrap, storage permissions, migrations, backups, and Nginx.
Do not run the default database seeder in production: it resets a known admin
credential.

Validate the production configuration from the `backend` directory after
creating the required `.env`:

```bash
docker compose -p swiftpyweb-prod --env-file .env -f docker-compose.prod.yml config -q
```

## Blog image uploads

The blog services accept category `image` and post `thumbnail` and `image`
as optional `UploadedFile` arguments. For multipart requests, controllers must
pass these files from `await request.file("image")` and
`await request.file("thumbnail")`; the form request excludes those fields from
validated data. Multipart text values for these fields are not used. JSON
requests can continue to provide image paths as strings. A new post requires
a thumbnail upload or path; omitting an upload on update preserves the existing
path. Uploads are limited to 2 MiB JPEG, PNG, or WebP files and checked for
matching file signatures. After a successful update, replaced images in the
corresponding blog upload directory are deleted; external or other storage
paths are left untouched. If cleanup fails, the update remains saved and an
error is reported.
The combined request-body limits are 3 MiB for categories and 5 MiB for posts.

## Admin blog routes

Under `/v1/admin/blog`, each of `categories`, `posts`, and `comments` supports
`GET /{resource}`, `GET /{resource}/{id}`, `POST /{resource}/create`,
`PUT /{resource}/{id}/update`, and `DELETE /{resource}/{id}/delete`. These routes
require an authenticated administrator.

## Public blog routes

The public blog API exposes active categories at `GET /v1/api/blog/categories`,
published posts at `GET /v1/api/blog/posts`, and a published post at
`GET /v1/api/blog/posts/{slug}`. The posts endpoint accepts `search` (a
case-insensitive substring of the title, excerpt, tags, or content) and
`category` (the category slug); filters can be combined. Only posts in active
categories are returned, and author details are limited to the public name.

## Public API references

Run `swiftpy migrate` before using API references. Existing and new references
are drafts until an administrator selects **Published**. Only published
references are returned by `GET /v1/api/api-references` and
`GET /v1/api/api-references/{slug}`; author and publication fields are excluded.
`GET /v1/api/api-reference-navigation` groups published references by active
documentation page; references without an active associated page are omitted.
Administrators can add a formatted quick example, constructor details, version,
and Markdown sections for properties, methods, validation, and examples.
Formatted examples are stored as Markdown in `quick_example`.
Markdown tables can be used for lists of properties and methods.

## Documentation assistant

The authenticated, page-grounded documentation assistant is disabled by default.
Enabling it requires both `AI_ENABLED=true` and `AI_DOCS_ASSISTANT_ENABLED=true`.
It currently supports active database-backed documentation pages only; a page's
active document, group, and version are resolved by the backend, and the browser
cannot submit page content or prompt instructions. Conversations are retained
until the owner deletes them or their account is deleted. Set `OPENAI_API_KEY`
and `OPENAI_MODEL` before enabling the feature. Run `swiftpy migrate` to create
the conversation and message tables. Keep the assistant-specific flag off until
the approved provider/budget, corpus retrieval, and admin operations are ready;
those full-plan phases are not implemented by this page-grounded slice.
