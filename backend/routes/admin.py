from __future__ import annotations

from swiftpy.auth import JWTGuard
from swiftpy.http.router import RouteGroup, Router

from app.http.middleware.admin_middleware import AdminMiddleware
from app.http.controllers.admin.account_controller import AccountController
from app.http.controllers.admin.api_reference_controller import ApiReferenceController
from app.http.controllers.admin.author_controller import AuthorController
from app.http.controllers.admin.blog_controller import BlogController
from app.http.controllers.admin.code_example_controller import CodeExampleController
from app.http.controllers.admin.doc_controller import DocController
from app.http.controllers.admin.job_controller import JobController
from app.http.controllers.admin.monetization_controller import MonetizationController

router = Router(prefix="/v1/admin", middleware=[JWTGuard, AdminMiddleware])


@router.group("/account")
def register_account_routes(group: RouteGroup) -> None:
    router.get("/profile", AccountController.profile)


@router.group("/blog")
def register_blog_routes(group: RouteGroup) -> None:
    category_body_limit = 3 * 1024 * 1024
    post_body_limit = 5 * 1024 * 1024

    group.get("/categories", BlogController.categories)
    group.get("/categories/{category_id}", BlogController.get_category)
    group.post(
        "/categories/create",
        BlogController.create_category,
        max_body_size=category_body_limit,
        max_content_length=category_body_limit,
    )
    group.put(
        "/categories/{category_id}/update",
        BlogController.update_category,
        max_body_size=category_body_limit,
        max_content_length=category_body_limit,
    )
    group.delete("/categories/{category_id}/delete", BlogController.delete_category)

    group.get("/tags", BlogController.tags)
    group.get("/tags/{tag_id}", BlogController.get_tag)
    group.post(
        "/tags/create",
        BlogController.create_tag,
    )
    group.put(
        "/tags/{tag_id}/update",
        BlogController.update_tag,
    )
    group.delete("/tags/{tag_id}/delete", BlogController.delete_tag)

    group.get("/posts", BlogController.posts)
    group.get("/posts/{post_id}", BlogController.get_post)
    group.get("/posts/{post_id}/views", BlogController.post_views)
    group.post(
        "/posts/create",
        BlogController.create_post,
        max_body_size=post_body_limit,
        max_content_length=post_body_limit,
    )
    group.put(
        "/posts/{post_id}/update",
        BlogController.update_post,
        max_body_size=post_body_limit,
        max_content_length=post_body_limit,
    )
    group.delete("/posts/{post_id}/delete", BlogController.delete_post)

    group.get("/comments", BlogController.comments)
    group.get("/comments/{comment_id}", BlogController.get_comment)
    group.post("/comments/create", BlogController.create_comment)
    group.put("/comments/{comment_id}/update", BlogController.update_comment)
    group.delete("/comments/{comment_id}/delete", BlogController.delete_comment)


@router.group("/users")
def register_author_routes(group: RouteGroup) -> None:
    group.get("/authors", AuthorController.authors)
    group.get("/authors/{author_id}", AuthorController.get_author)
    group.post(
        "/authors/create",
        AuthorController.create_author,
        max_body_size=3 * 1024 * 1024,
        max_content_length=3 * 1024 * 1024,
    )
    group.put(
        "/authors/{author_id}/update",
        AuthorController.update_author,
        max_body_size=3 * 1024 * 1024,
        max_content_length=3 * 1024 * 1024,
    )
    group.delete("/authors/{author_id}/delete", AuthorController.delete_author)


@router.group("/docs")
def register_docs_routes(group: RouteGroup) -> None:
    group.get("/versions", DocController.versions)
    group.get("/versions/{version_id}", DocController.get_version)
    group.post("/versions/create", DocController.create_version)
    group.put("/versions/{version_id}/update", DocController.update_version)
    group.delete("/versions/{version_id}/delete", DocController.delete_version)

    group.get("/groups", DocController.groups)
    group.get("/groups/{group_id}", DocController.get_group)
    group.post(
        "/groups/create",
        DocController.create_group,
        max_body_size=3 * 1024 * 1024,
        max_content_length=3 * 1024 * 1024,
    )
    group.put(
        "/groups/{group_id}/update",
        DocController.update_group,
        max_body_size=3 * 1024 * 1024,
        max_content_length=3 * 1024 * 1024,
    )
    group.delete("/groups/{group_id}/delete", DocController.delete_group)

    group.get("/contents", DocController.contents)
    group.get("/contents/{doc_id}", DocController.get_content)
    group.post("/contents/create", DocController.create_content)
    group.put("/contents/{doc_id}/update", DocController.update_content)
    group.delete("/contents/{doc_id}/delete", DocController.delete_content)

    group.post(
        "/media/upload",
        DocController.upload_media,
        max_body_size=3 * 1024 * 1024,
        max_content_length=3 * 1024 * 1024,
    )

    group.get("/api-references", ApiReferenceController.references)
    group.get("/api-references/{reference_id}", ApiReferenceController.get_reference)
    group.post("/api-references/create", ApiReferenceController.create_reference)
    group.put(
        "/api-references/{reference_id}/update",
        ApiReferenceController.update_reference,
    )
    group.delete(
        "/api-references/{reference_id}/delete",
        ApiReferenceController.delete_reference,
    )

    group.get("/code-examples", CodeExampleController.examples)
    group.get("/code-examples/{example_id}", CodeExampleController.get_example)
    group.post("/code-examples/create", CodeExampleController.create_example)
    group.put(
        "/code-examples/{example_id}/update",
        CodeExampleController.update_example,
    )
    group.delete(
        "/code-examples/{example_id}/delete",
        CodeExampleController.delete_example,
    )


@router.group("/job-categories")
def register_job_category_routes(group: RouteGroup) -> None:
    group.get("", JobController.categories)
    group.post("/create", JobController.create_category)
    group.get("/{category_id}", JobController.get_category)
    group.put("/{category_id}/update", JobController.update_category)
    group.delete("/{category_id}/delete", JobController.delete_category)


@router.group("/jobs")
def register_job_routes(group: RouteGroup) -> None:
    group.get("", JobController.jobs)
    group.post("/create", JobController.create_job)
    group.get("/{job_id}", JobController.get_job)
    group.put("/{job_id}/update", JobController.update_job)
    group.delete("/{job_id}/delete", JobController.delete_job)


@router.group("/monetization")
def register_monetization_routes(group: RouteGroup) -> None:
    group.get("/settings", MonetizationController.settings)
    group.put("/settings", MonetizationController.update_settings)
    group.get("/summary", MonetizationController.summary)
    group.get("/subscriptions", MonetizationController.subscriptions)
    group.get("/transactions", MonetizationController.transactions)
