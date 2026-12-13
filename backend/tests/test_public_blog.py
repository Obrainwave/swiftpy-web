from __future__ import annotations

import unittest
from typing import Any
from unittest.mock import AsyncMock, patch

from swiftpy import Application, NotFoundError
from swiftpy.database import Paginator
from swiftpy.database.orm.model import ModelQueryBuilder
from swiftpy.testing.http_client import TestClient

from app.models.blog_category import BlogCategory
from app.models.blog_post import BlogPost
from app.models.blog_tag import BlogTag
from app.repositories.blog_repository import BlogRepository
from app.services.blog_service import BlogService, _serialize_public_tags
from app.services.doc_service import DocService
from routes.api import router


class PublicBlogTests(unittest.IsolatedAsyncioTestCase):
    async def test_filtered_search_uses_grouped_parameterized_query(self) -> None:
        captured = []

        original_where = BlogPost.where

        def capture(*args: Any) -> Any:
            query = original_where(*args)
            get_patch = patch.object(
                query, "get", new_callable=AsyncMock, return_value=[]
            )
            get_patch.start()
            self.addCleanup(get_patch.stop)
            captured.append(query)
            return query

        with patch.object(BlogPost, "where", side_effect=capture):
            await BlogRepository().get_posts("50%_\\", "python")

        sql, params = captured[0].to_sql()
        self.assertIn('"status" =', sql)
        self.assertIn('"is_active" =', sql)
        self.assertIn('"slug" =', sql)
        self.assertIn('("title" ILIKE', sql)
        self.assertIn('OR "excerpt" ILIKE', sql)
        self.assertIn('OR "content" ILIKE', sql)
        self.assertIn('FROM "blog_tags" INNER JOIN "blog_post_tags"', sql)
        self.assertIn('"blog_tags"."name" ILIKE', sql)
        self.assertEqual(params[:2], ["published", True])
        self.assertIn("python", params)
        self.assertIn("%50\\%\\_\\\\%", params)

    async def test_detail_rejects_missing_or_unpublished_post(self) -> None:
        query = BlogPost.where("status", "published")
        with (
            patch.object(query, "first", new_callable=AsyncMock, return_value=None),
            patch.object(BlogPost, "where", return_value=query),
        ):
            with self.assertRaises(NotFoundError):
                await BlogRepository().get_post("missing")

    async def test_public_post_strips_pivot_metadata_from_tags(self) -> None:
        post = BlogPost(
            title="Post",
            slug="post",
            content="Body",
            status="published",
        )
        post.force_fill(id=1)
        tag = BlogTag._hydrate({"id": 7, "name": "Async", "slug": "async"})
        post._loaded_relations["tags"] = [tag]
        service = BlogService()

        with patch.object(
            service.repo, "get_post", new_callable=AsyncMock, return_value=post
        ):
            payload = await service.get_post("post")
        self.assertEqual(payload["tags"], [{"id": 7, "name": "Async", "slug": "async"}])
        self.assertEqual(
            _serialize_public_tags([{"id": 9, "name": "ORM", "slug": "orm", "pivot": {"x": 1}}]),
            [{"id": 9, "name": "ORM", "slug": "orm"}],
        )

    async def test_top_categories_limits_to_five_by_published_count(self) -> None:
        categories = [
            BlogCategory._hydrate(
                {
                    "id": idx,
                    "name": f"Cat {idx}",
                    "slug": f"cat-{idx}",
                    "sort_order": idx,
                    "image": None,
                    "posts_count": count,
                }
            )
            for idx, count in enumerate((3, 12, 7, 1, 9), start=1)
        ]

        service = BlogService()
        with patch.object(
            service.repo,
            "get_top_categories",
            new_callable=AsyncMock,
            return_value=categories,
        ):
            top = await service.get_top_categories(limit=5)
        self.assertEqual(len(top), 5)
        counts = [item["posts_count"] for item in top]
        self.assertEqual(counts, sorted(counts, reverse=True))

    async def test_category_slug_is_not_changed(self) -> None:
        captured: list[ModelQueryBuilder[Any]] = []
        paginator: Paginator[BlogPost] = Paginator(
            [], total=0, per_page=50, current_page=1
        )

        async def fake_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 50,
            page: int = 1,
        ) -> Paginator[BlogPost]:
            captured.append(builder)
            return paginator

        service = BlogService()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            await service.get_posts("  Python  ", " tech")

        _, params = captured[0].to_sql()
        self.assertIn("Python", params)
        self.assertNotIn("python", params)

    async def test_public_routes_forward_filters_and_serve_thumbnails(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(router)
        blog = AsyncMock(spec=BlogService)
        blog.get_categories.return_value = [{"slug": "python", "name": "Python"}]
        blog.get_top_categories.return_value = [
            {"id": 1, "slug": "python", "name": "Python", "posts_count": 4}
        ]
        blog.get_posts.return_value = [{"slug": "post"}]
        blog.get_recent_posts.return_value = [
            {"id": i, "slug": f"recent-{i}", "title": f"Recent {i}", "tags": []}
            for i in range(1, 11)
        ]
        blog.get_post.return_value = {"id": 9, "slug": "post", "content": "Body", "tags": []}
        storage = AsyncMock(spec=DocService)
        storage.read_public_upload.return_value = (b"image", "image/png")
        app.container.instance(BlogService, blog)
        app.container.instance(DocService, storage)

        async with TestClient(app) as client:
            response = await client.get("/v1/api/blog/posts?search=python&category=python")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["data"][0]["slug"], "post")
            blog.get_posts.assert_awaited_once_with(
                category="python", search="python", page=1, per_page=50
            )
            recent = await client.get("/v1/api/blog/posts/recent?limit=10")
            self.assertEqual(recent.status_code, 200)
            self.assertEqual(len(recent.json()["data"]), 10)
            blog.get_recent_posts.assert_awaited_once_with(limit=10)
            self.assertEqual((await client.get("/v1/api/blog/categories")).status_code, 200)
            top_res = await client.get("/v1/api/blog/categories/top?limit=5")
            self.assertEqual(top_res.status_code, 200)
            blog.get_top_categories.assert_awaited_once_with(limit=5)
            detail = await client.get("/v1/api/blog/posts/post")
            self.assertEqual(detail.json()["data"]["content"], "Body")
            thumbnail = await client.get("/v1/api/storage/blog_posts/thumbnails/test.png")
            self.assertEqual(thumbnail.status_code, 200)
            storage.read_public_upload.assert_awaited_once_with(
                "blog_posts/thumbnails", "test.png"
            )
