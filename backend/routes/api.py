from __future__ import annotations

from app.http.controllers.doc_controller import DocController
from app.http.controllers.blog_controller import BlogController
from app.http.controllers.code_example_controller import CodeExampleController
from app.http.controllers.api_reference_controller import ApiReferenceController
from app.http.controllers.job_controller import JobController
from app.http.controllers.subscription_controller import SubscriptionController
from swiftpy.http.request import Request
from swiftpy.http.response import Response, json_response
from swiftpy.http.router import RouteGroup, Router

from app.helpers.helpers import success
from app.http.requests.auth_request import LoginRequest, RefreshRequest
from app.services.auth_service import AuthService
from app.services.doc_service import DocService

router = Router(prefix="/v1/api")


@router.get("/health")
async def health_check(request: Request) -> Response:
    """Health check endpoint for container orchestrators and monitoring."""
    return json_response({"status": "ok", "app": "SwiftPY"})


@router.get("/storage/{folder}/{filename}")
async def public_storage_file(
    folder: str, filename: str, service: DocService
) -> Response:
    """Serve allowed public uploaded assets such as doc group hero images."""
    content, content_type = await service.read_public_upload(folder, filename)
    return Response(
        content=content,
        status_code=200,
        headers={
            "Content-Type": content_type,
            "Cache-Control": "public, max-age=3600",
        },
    )


@router.get("/storage/blog_posts/thumbnails/{filename}")
async def public_blog_thumbnail(filename: str, service: DocService) -> Response:
    content, content_type = await service.read_public_upload("blog_posts/thumbnails", filename)
    return Response(
        content=content,
        status_code=200,
        headers={"Content-Type": content_type, "Cache-Control": "public, max-age=3600"},
    )


router.post("/webhooks/paystack", SubscriptionController.paystack_webhook)


@router.group("/blog")
def register_blog_routes(group: RouteGroup) -> None:
    group.get("/categories/top", BlogController.top_categories)
    group.get("/categories", BlogController.categories)
    group.get("/posts/recent", BlogController.recent_posts)
    group.get("/posts", BlogController.posts)
    group.post("/posts/{slug}/like", BlogController.toggle_like)
    group.get("/posts/{slug}", BlogController.post)


@router.group("/jobs")
def register_job_routes(group: RouteGroup) -> None:
    group.get("", JobController.index)
    group.get("/categories", JobController.categories)
    group.get("/{slug}", JobController.show)


@router.group("/code-examples")
def register_code_example_routes(group: RouteGroup) -> None:
    group.get("", CodeExampleController.index)
    group.get("/{slug}", CodeExampleController.show)


@router.group("/api-references")
def register_api_reference_routes(group: RouteGroup) -> None:
    group.get("", ApiReferenceController.index)
    group.get("/{slug}", ApiReferenceController.show)


router.get("/api-reference-navigation", ApiReferenceController.navigation)


@router.group("/docs")
def register_doc_routes(group: RouteGroup) -> None:
    group.get("/versions", DocController.versions)
    group.get("/version/{slug}", DocController.version)

    group.get("/groups", DocController.groups)
    group.get("/groups/{slug}", DocController.group)
    group.get("/groups/{version_id}/version", DocController.groups_by_version)

    group.get("/content", DocController.docs)
    group.get("/content/{slug}", DocController.doc)
    group.get("/content/{group_id}/group", DocController.docs_by_group)
    group.get("/content/{version_id}/version", DocController.docs_by_version)


@router.group("/auth")
def register_auth_routes(group: RouteGroup) -> None:
    @group.post("/login")
    async def login(payload: LoginRequest, service: AuthService) -> Response:
        data = await service.login(payload.email, payload.password)

        return success("Successfully logged in", data)

    @group.post("/refresh")
    async def refresh(payload: RefreshRequest, service: AuthService) -> Response:
        data = await service.refresh(payload.refresh_token)

        return success("Successfully refreshed tokens", data)
