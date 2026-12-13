from __future__ import annotations

from swiftpy.auth import auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_pagination_params, success
from app.http.requests.author.post_request import (
    AuthorPostCreateRequest,
    AuthorPostPublishRequest,
    AuthorPostStatusRequest,
    AuthorPostUpdateRequest,
    AuthorTagCreateRequest,
)
from app.services.admin.image_uploads import image_dimension_rules
from app.services.author.author_post_service import AuthorPostService
from app.services.blog_schedule_service import BlogScheduleService


class PostController:
    """Author-scoped blog post, taxonomy, and editor media upload controller."""

    async def index(self, request: Request, service: AuthorPostService) -> Response:
        await BlogScheduleService().sync_due_posts()
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=10
        )
        search = request.query_params.get("search", "")
        status = request.query_params.get("status", "all")
        sort = request.query_params.get("sort", "newest")
        raw_category = request.query_params.get("blog_category_id", "").strip()
        blog_category_id: int | None = None
        if raw_category and raw_category != "all":
            try:
                parsed = int(raw_category)
                if parsed >= 1:
                    blog_category_id = parsed
            except ValueError:
                blog_category_id = None

        posts = await service.paginate_posts(
            int(auth().user().id),
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            sort=sort,
            blog_category_id=blog_category_id,
        )
        return success("Author posts fetched successfully", posts)

    async def show(self, post_id: int, service: AuthorPostService) -> Response:
        await BlogScheduleService().sync_due_posts()
        post = await service.get_post(int(auth().user().id), post_id)
        return success("Author post fetched successfully", post)

    async def store(
        self,
        request: Request,
        form: AuthorPostCreateRequest,
        service: AuthorPostService,
    ) -> Response:
        post = await service.create_post(
            int(auth().user().id),
            form.validated(),
            thumbnail=await request.file("thumbnail"),
            image=await request.file("image"),
        )
        return success("Blog post created successfully", post)

    async def update(
        self,
        post_id: int,
        request: Request,
        form: AuthorPostUpdateRequest,
        service: AuthorPostService,
    ) -> Response:
        post = await service.update_post(
            int(auth().user().id),
            post_id,
            form.validated(),
            thumbnail=await request.file("thumbnail"),
            image=await request.file("image"),
        )
        return success("Blog post updated successfully", post)

    async def update_status(
        self,
        post_id: int,
        form: AuthorPostStatusRequest,
        service: AuthorPostService,
    ) -> Response:
        post = await service.update_post_status(
            int(auth().user().id),
            post_id,
            form.validated(),
        )
        return success("Blog post status updated successfully", post)

    async def publish(
        self,
        post_id: int,
        form: AuthorPostPublishRequest,
        service: AuthorPostService,
    ) -> Response:
        post = await service.publish_post(
            int(auth().user().id),
            post_id,
            form.validated(),
        )
        return success("Blog post published successfully", post)

    async def destroy(self, post_id: int, service: AuthorPostService) -> Response:
        deleted = await service.delete_post(int(auth().user().id), post_id)
        return success("Blog post deleted successfully", deleted)

    async def categories(self, service: AuthorPostService) -> Response:
        categories = await service.get_categories()
        return success("Blog categories fetched successfully", categories)

    async def tags(self, request: Request, service: AuthorPostService) -> Response:
        search = request.query_params.get("search", "")
        raw_limit = request.query_params.get("limit", "50")
        try:
            limit = max(1, min(int(raw_limit), 100))
        except ValueError:
            limit = 50
        tags = await service.search_tags(search=search, limit=limit)
        return success("Blog tags fetched successfully", tags)

    async def create_tag(
        self, form: AuthorTagCreateRequest, service: AuthorPostService
    ) -> Response:
        tag = await service.find_or_create_tag(form.validated())
        return success("Blog tag saved successfully", tag)

    async def upload_media(
        self, request: Request, service: AuthorPostService
    ) -> Response:
        validated = await request.validate(image_dimension_rules())
        image = await request.file("image")
        uploaded = await service.upload_editor_image(
            image,
            width=validated.get("width"),
            height=validated.get("height"),
        )
        return success("Image uploaded successfully", uploaded)
