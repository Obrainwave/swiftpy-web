from __future__ import annotations

from swiftpy.auth import JWTGuard
from swiftpy.http.router import RouteGroup, Router

from app.http.middleware.admin_middleware import AdminMiddleware
from app.http.controllers.admin.account_controller import AccountController
from app.http.controllers.admin.blog_controller import BlogController
from app.http.controllers.admin.doc_controller import DocController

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

    group.get("/posts", BlogController.posts)
    group.get("/posts/{post_id}", BlogController.get_post)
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
