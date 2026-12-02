from __future__ import annotations

import unittest
from typing import Any
from unittest.mock import AsyncMock, patch

from swiftpy import Application, NotFoundError
from swiftpy.testing.http_client import TestClient

from app.models.blog_post import BlogPost
from app.repositories.blog_repository import BlogRepository
from app.services.blog_service import BlogService
from app.services.doc_service import DocService
from routes.api import router


class PublicBlogTests(unittest.IsolatedAsyncioTestCase):
    async def test_filtered_search_uses_grouped_parameterized_query(self) -> None:
        captured = []

        original_where = BlogPost.where

        def capture(*args: Any) -> Any:
            query = original_where(*args)
            query.get = AsyncMock(return_value=[])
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
        self.assertIn('OR "tags" ILIKE', sql)
        self.assertIn('OR "content" ILIKE', sql)
        self.assertEqual(params[:2], ["published", True])
        self.assertIn("python", params)
        self.assertIn("%50\\%\\_\\\\%", params)

    async def test_detail_rejects_missing_or_unpublished_post(self) -> None:
        query = BlogPost.where("status", "published")
        query.first = AsyncMock(return_value=None)
        with patch.object(BlogPost, "where", return_value=query):
            with self.assertRaises(NotFoundError):
                await BlogRepository().get_post("missing")

    async def test_public_payload_excludes_private_author_fields(self) -> None:
        post = unittest.mock.Mock(spec=BlogPost)
        post.to_dict.return_value = {
            "id": 1,
            "title": "Post",
            "content": "Body",
            "category": {"id": 2, "name": "Python", "slug": "python", "is_active": True},
            "author": {"name": "Writer", "email": "private", "phone": "private"},
        }
        summary = BlogService.public_post(post)
        self.assertNotIn("content", summary)
        self.assertEqual(summary["author"], {"name": "Writer"})
        self.assertEqual(BlogService.public_post(post, include_content=True)["content"], "Body")

    async def test_category_slug_is_not_changed(self) -> None:
        service = BlogService()
        service.repo.get_posts = AsyncMock(return_value=[])
        await service.get_posts("  Python  ", " tech")
        service.repo.get_posts.assert_awaited_once_with("Python", " tech")

    async def test_public_routes_forward_filters_and_serve_thumbnails(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(router)
        blog = AsyncMock(spec=BlogService)
        blog.get_categories.return_value = [{"slug": "python", "name": "Python"}]
        blog.get_posts.return_value = [{"slug": "post"}]
        blog.get_post.return_value = {"slug": "post", "content": "Body"}
        storage = AsyncMock(spec=DocService)
        storage.read_public_upload.return_value = (b"image", "image/png")
        app.container.instance(BlogService, blog)
        app.container.instance(DocService, storage)

        async with TestClient(app) as client:
            response = await client.get("/v1/api/blog/posts?search=python&category=python")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["data"][0]["slug"], "post")
            blog.get_posts.assert_awaited_once_with("python", "python")
            self.assertEqual((await client.get("/v1/api/blog/categories")).status_code, 200)
            detail = await client.get("/v1/api/blog/posts/post")
            self.assertEqual(detail.json()["data"]["content"], "Body")
            thumbnail = await client.get("/v1/api/storage/blog_posts/thumbnails/test.png")
            self.assertEqual(thumbnail.status_code, 200)
            storage.read_public_upload.assert_awaited_once_with("blog_posts/thumbnails", "test.png")
