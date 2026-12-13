from __future__ import annotations

from app.services.admin.blog_tag_service import BlogTagService
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_optional_bool, parse_pagination_params, success
from app.http.requests.admin.blog_request import (
    BlogCategoryCreateRequest,
    BlogCategoryUpdateRequest,
    BlogCommentCreateRequest,
    BlogCommentUpdateRequest,
    BlogPostCreateRequest,
    BlogPostUpdateRequest, BlogTagCreateRequest, BlogTagUpdateRequest,
)
from app.services.admin.blog_category_service import BlogCategoryService
from app.services.admin.blog_comment_service import BlogCommentService
from app.services.admin.blog_post_service import BlogPostService


class BlogController:
    """Admin endpoints for blog categories, posts, and comments."""

    async def categories(self, request: Request, service: BlogCategoryService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        categories = await service.paginate_blog_categories(
            page=page,
            per_page=per_page,
            search=search,
        )
        return success("Blog categories fetched successfully", categories)

    async def get_category(self, category_id: int, service: BlogCategoryService) -> Response:
        category = await service.get_blog_category(category_id)
        return success("Blog category fetched successfully", category)

    async def create_category(
        self, request: Request, form: BlogCategoryCreateRequest, service: BlogCategoryService
    ) -> Response:
        category = await service.create_blog_category(
            form.validated(), image=await request.file("image")
        )
        return success("Blog category created successfully", category)

    async def update_category(
        self,
        category_id: int,
        request: Request,
        form: BlogCategoryUpdateRequest,
        service: BlogCategoryService,
    ) -> Response:
        category = await service.update_blog_category(
            category_id, form.validated(), image=await request.file("image")
        )
        return success("Blog category updated successfully", category)

    async def delete_category(self, category_id: int, service: BlogCategoryService) -> Response:
        result = await service.delete_blog_category(category_id)
        return success("Blog category deleted successfully", result)

    async def posts(self, request: Request, service: BlogPostService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        status = request.query_params.get("status", "")
        raw_category = request.query_params.get("blog_category_id", "").strip()
        blog_category_id: int | None = None
        if raw_category and raw_category != "all":
            try:
                parsed_cat = int(raw_category)
                if parsed_cat >= 1:
                    blog_category_id = parsed_cat
            except ValueError:
                blog_category_id = None
        posts = await service.paginate_blog_posts(
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            blog_category_id=blog_category_id,
        )
        return success("Blog posts fetched successfully", posts)

    async def get_post(self, post_id: int, service: BlogPostService) -> Response:
        return success("Blog post fetched successfully", await service.get_blog_post(post_id))

    async def post_views(self, post_id: int, service: BlogPostService) -> Response:
        views = await service.get_blog_post_views(post_id)
        return success("Blog post views fetched successfully", views)

    async def create_post(
        self, request: Request, form: BlogPostCreateRequest, service: BlogPostService
    ) -> Response:
        post = await service.create_blog_post(
            form.validated(),
            thumbnail=await request.file("thumbnail"),
            image=await request.file("image"),
        )
        return success("Blog post created successfully", post)

    async def update_post(
        self,
        post_id: int,
        request: Request,
        form: BlogPostUpdateRequest,
        service: BlogPostService,
    ) -> Response:
        post = await service.update_blog_post(
            post_id,
            form.validated(),
            thumbnail=await request.file("thumbnail"),
            image=await request.file("image"),
        )
        return success("Blog post updated successfully", post)

    async def delete_post(self, post_id: int, service: BlogPostService) -> Response:
        result = await service.delete_blog_post(post_id)
        return success("Blog post deleted successfully", result)

    async def comments(self, service: BlogCommentService) -> Response:
        comments = await service.get_blog_comments()
        return success("Blog comments fetched successfully", comments)

    async def get_comment(self, comment_id: int, service: BlogCommentService) -> Response:
        comment = await service.get_blog_comment(comment_id)
        return success("Blog comment fetched successfully", comment)

    async def create_comment(
        self, form: BlogCommentCreateRequest, service: BlogCommentService
    ) -> Response:
        comment = await service.create_blog_comment(form.validated())
        return success("Blog comment created successfully", comment)

    async def update_comment(
        self, comment_id: int, form: BlogCommentUpdateRequest, service: BlogCommentService
    ) -> Response:
        comment = await service.update_blog_comment(comment_id, form.validated())
        return success("Blog comment updated successfully", comment)

    async def delete_comment(self, comment_id: int, service: BlogCommentService) -> Response:
        result = await service.delete_blog_comment(comment_id)
        return success("Blog comment deleted successfully", result)
    
    async def tags(self, request: Request, service: BlogTagService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        is_active = parse_optional_bool(request.query_params.get("is_active"))
        tags = await service.paginate_blog_tags(
            page=page,
            per_page=per_page,
            search=search,
            is_active=is_active,
        )
        return success("Blog tags fetched successfully", tags)

    async def get_tag(self, tag_id: int, service: BlogTagService) -> Response:
        tag = await service.get_blog_tag(tag_id)
        return success("Blog tag fetched successfully", tag)

    async def create_tag(
        self, form: BlogTagCreateRequest, service: BlogTagService
    ) -> Response:
        tag = await service.create_blog_tag(
            form.validated()
        )
        return success("Blog tag created successfully", tag)

    async def update_tag(
        self,
        tag_id: int,
        form: BlogTagUpdateRequest,
        service: BlogTagService,
    ) -> Response:
        tag = await service.update_blog_tag(
            tag_id, form.validated()
        )
        return success("Blog tag updated successfully", tag)

    async def delete_tag(self, tag_id: int, service: BlogTagService) -> Response:
        result = await service.delete_blog_tag(tag_id)
        return success("Blog tag deleted successfully", result)
