from __future__ import annotations

import unittest
from typing import Any
from unittest.mock import AsyncMock, patch

from swiftpy import Application
from swiftpy.database import Paginator
from swiftpy.database.orm.model import ModelQueryBuilder
from swiftpy.testing.http_client import TestClient

from app.helpers.helpers import parse_pagination_params
from app.http.controllers.admin.blog_controller import BlogController as AdminBlogController
from app.models.blog_category import BlogCategory
from app.models.blog_post import BlogPost
from app.repositories.admin.blog_category_repository import BlogCategoryRepository
from app.repositories.admin.blog_post_repository import BlogPostRepository
from app.repositories.blog_repository import BlogRepository
from app.services.admin.blog_category_service import BlogCategoryService
from app.services.admin.blog_post_service import BlogPostService
from app.services.blog_service import BlogService
from routes.api import router as public_api_router


def _sample_category(category_id: int = 1) -> BlogCategory:
    category = BlogCategory(
        parent_id=None,
        name=f"Category {category_id}",
        slug=f"category-{category_id}",
        description="Secret admin notes",
        sort_order=category_id,
        image=None,
        is_active=True,
    )
    category.id = category_id
    return category


def _sample_post(post_id: int = 1) -> BlogPost:
    post = BlogPost(
        title=f"Post {post_id}",
        slug=f"post-{post_id}",
        blog_category_id=1,
        author_id=1,
        excerpt="Short summary",
        content="Full body",
        sort_order=post_id,
        tags="python,orm",
        status="published",
    )
    post.id = post_id
    return post


class BlogPaginationTests(unittest.IsolatedAsyncioTestCase):
    def test_parse_pagination_params_defaults_clamps_and_fallbacks(self) -> None:
        self.assertEqual(parse_pagination_params({}, default_per_page=20), (1, 20))
        self.assertEqual(parse_pagination_params({}, default_per_page=50), (1, 50))
        self.assertEqual(
            parse_pagination_params({"page": "3", "per_page": "40"}, default_per_page=20),
            (3, 40),
        )
        self.assertEqual(
            parse_pagination_params({"page": "2", "per_page": "999"}, default_per_page=50),
            (2, 100),
        )
        self.assertEqual(
            parse_pagination_params(
                {"page": "-4", "per_page": "not-a-number"},
                default_per_page=20,
            ),
            (1, 20),
        )
        self.assertEqual(
            parse_pagination_params({"page": "0", "per_page": "0"}, default_per_page=50),
            (1, 50),
        )

    async def test_admin_category_repository_and_service_paginate_20_per_page(self) -> None:
        captured: list[tuple[ModelQueryBuilder[Any], int, int]] = []
        paginator = Paginator([_sample_category(1)], total=25, per_page=20, current_page=1)

        async def fake_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 15,
            page: int = 1,
        ) -> Paginator[BlogCategory]:
            captured.append((builder, per_page, page))
            return paginator

        repo = BlogCategoryRepository()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            result = await repo.paginate_blog_categories(search="50%_dev")

        self.assertIs(result, paginator)
        self.assertEqual(len(captured), 1)
        builder, used_per_page, used_page = captured[0]
        self.assertEqual((used_per_page, used_page), (20, 1))
        sql, params = builder.to_sql()
        self.assertIn('"name" ILIKE', sql)
        self.assertIn('OR "slug" ILIKE', sql)
        self.assertIn('OR "description" ILIKE', sql)
        self.assertIn('ORDER BY "sort_order" ASC', sql)
        self.assertEqual(params, ["%50\\%\\_dev%", "%50\\%\\_dev%", "%50\\%\\_dev%"])

        service = BlogCategoryService()
        with patch.object(
            service.repo,
            "paginate_blog_categories",
            new_callable=AsyncMock,
            return_value=paginator,
        ) as mock_repo_paginate:
            envelope = await service.paginate_blog_categories(page=2, per_page=20, search="api")

        mock_repo_paginate.assert_awaited_once_with(page=2, per_page=20, search="api")
        self.assertEqual(envelope["total"], 25)
        self.assertEqual(envelope["per_page"], 20)
        self.assertEqual(envelope["last_page"], 2)
        self.assertEqual(len(envelope["data"]), 1)

    async def test_admin_post_repository_and_service_paginate_20_per_page_with_filters(self) -> None:
        captured: list[tuple[ModelQueryBuilder[Any], int, int]] = []
        paginator = Paginator([_sample_post(1)], total=42, per_page=20, current_page=2)

        async def fake_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 15,
            page: int = 1,
        ) -> Paginator[BlogPost]:
            captured.append((builder, per_page, page))
            return paginator

        repo = BlogPostRepository()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            result = await repo.paginate_blog_posts(
                page=2,
                per_page=20,
                search="orm",
                status="draft",
                blog_category_id=7,
            )

        self.assertIs(result, paginator)
        builder, used_per_page, used_page = captured[0]
        self.assertEqual((used_per_page, used_page), (20, 2))
        sql, params = builder.to_sql()
        self.assertIn('"title" ILIKE', sql)
        self.assertIn('INNER JOIN "blog_post_tags"', sql)
        self.assertIn('"blog_tags"."name" ILIKE', sql)
        self.assertIn('"status" =', sql)
        self.assertIn('"blog_category_id" =', sql)
        self.assertIn("draft", params)
        self.assertIn(7, params)

        # Ensure status="all" does not add a WHERE status clause
        captured.clear()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            await repo.paginate_blog_posts(page=1, per_page=20, status="all")
        sql_all, _ = captured[0][0].to_sql()
        self.assertNotIn('"status" =', sql_all)

        service = BlogPostService()
        with patch.object(
            service.repo,
            "paginate_blog_posts",
            new_callable=AsyncMock,
            return_value=paginator,
        ) as mock_repo_paginate:
            envelope = await service.paginate_blog_posts(
                page=2,
                per_page=20,
                search="orm",
                status="draft",
                blog_category_id=7,
            )

        mock_repo_paginate.assert_awaited_once_with(
            page=2,
            per_page=20,
            search="orm",
            status="draft",
            blog_category_id=7,
        )
        self.assertEqual(envelope["current_page"], 2)
        self.assertEqual(envelope["per_page"], 20)
        self.assertEqual(envelope["total"], 42)
        self.assertEqual(envelope["last_page"], 3)

    async def test_public_blog_service_paginates_categories_and_posts_at_50_per_page(self) -> None:
        cat_captured: list[tuple[ModelQueryBuilder[Any], int, int]] = []
        cat_paginator = Paginator([_sample_category(3)], total=111, per_page=50, current_page=2)

        async def fake_cat_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 15,
            page: int = 1,
        ) -> Paginator[BlogCategory]:
            cat_captured.append((builder, per_page, page))
            return cat_paginator

        public_service = BlogService()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_cat_paginate):
            cat_payload = await public_service.get_categories(page=2)

        cat_builder, cat_per_page, cat_page = cat_captured[0]
        self.assertEqual((cat_per_page, cat_page), (50, 2))
        cat_sql, cat_params = cat_builder.to_sql()
        self.assertIn('"is_active" =', cat_sql)
        self.assertEqual(cat_params, [True])
        self.assertEqual(cat_payload["per_page"], 50)
        self.assertEqual(cat_payload["current_page"], 2)
        self.assertEqual(cat_payload["total"], 111)
        self.assertEqual(cat_payload["last_page"], 3)
        # Only public category fields are exposed
        self.assertEqual(
            set(cat_payload["data"][0].keys()),
            {"id", "name", "slug", "parent_id", "sort_order", "image"},
        )
        self.assertNotIn("description", cat_payload["data"][0])

        post_captured: list[tuple[ModelQueryBuilder[Any], int, int]] = []
        post_paginator = Paginator([_sample_post(9)], total=65, per_page=50, current_page=1)

        async def fake_post_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 15,
            page: int = 1,
        ) -> Paginator[BlogPost]:
            post_captured.append((builder, per_page, page))
            return post_paginator

        with patch.object(ModelQueryBuilder, "paginate", new=fake_post_paginate):
            post_payload = await public_service.get_posts(
                category="python",
                search="migrations",
                page=1,
            )

        post_builder, post_per_page, post_page = post_captured[0]
        self.assertEqual((post_per_page, post_page), (50, 1))
        post_sql, post_params = post_builder.to_sql()
        self.assertIn('"status" =', post_sql)
        self.assertIn('"is_active" =', post_sql)
        self.assertIn('"slug" =', post_sql)
        self.assertIn('"title" ILIKE', post_sql)
        self.assertIn('ORDER BY "created_at" DESC', post_sql)
        self.assertIn("python", post_params)
        self.assertEqual(post_payload["per_page"], 50)
        self.assertEqual(post_payload["total"], 65)
        self.assertEqual(post_payload["last_page"], 2)

        # Avoid unused warning if repository method wasn't exercised separately
        repo = BlogRepository()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_cat_paginate):
            direct_cat_paginator = await repo.paginate_categories()
        self.assertIs(direct_cat_paginator, cat_paginator)

    async def test_admin_and_public_controllers_forward_pagination_and_filters(self) -> None:
        # 1. Admin controller
        admin_app = Application(auto_discover_providers=False)
        admin_categories = AsyncMock(spec=BlogCategoryService)
        admin_posts = AsyncMock(spec=BlogPostService)
        admin_categories.paginate_blog_categories.return_value = {
            "data": [],
            "current_page": 2,
            "per_page": 20,
            "total": 25,
            "last_page": 2,
            "from": 21,
            "to": 25,
            "has_more_pages": False,
            "has_previous_page": True,
        }
        admin_posts.paginate_blog_posts.return_value = {
            "data": [],
            "current_page": 3,
            "per_page": 100,
            "total": 210,
            "last_page": 3,
            "from": 201,
            "to": 210,
            "has_more_pages": False,
            "has_previous_page": True,
        }
        admin_app.container.instance(BlogCategoryService, admin_categories)
        admin_app.container.instance(BlogPostService, admin_posts)
        admin_app.get("/categories", AdminBlogController.categories)
        admin_app.get("/posts", AdminBlogController.posts)

        async with TestClient(admin_app) as client:
            res_cat_default = await client.get("/categories")
            self.assertEqual(res_cat_default.status_code, 200)
            admin_categories.paginate_blog_categories.assert_awaited_with(
                page=1, per_page=20, search=""
            )

            res_cat_page2 = await client.get("/categories?page=2&search=ops")
            self.assertEqual(res_cat_page2.status_code, 200)
            admin_categories.paginate_blog_categories.assert_awaited_with(
                page=2, per_page=20, search="ops"
            )

            res_posts = await client.get(
                "/posts?page=3&per_page=999&status=draft&blog_category_id=12&search=rag"
            )
            self.assertEqual(res_posts.status_code, 200)
            admin_posts.paginate_blog_posts.assert_awaited_with(
                page=3,
                per_page=100,
                search="rag",
                status="draft",
                blog_category_id=12,
            )

            await client.get("/posts?blog_category_id=bad&per_page=not_int")
            admin_posts.paginate_blog_posts.assert_awaited_with(
                page=1,
                per_page=20,
                search="",
                status="",
                blog_category_id=None,
            )

        # 2. Public controller
        public_app = Application(auto_discover_providers=False)
        public_app.include_router(public_api_router)
        public_blog = AsyncMock(spec=BlogService)
        public_blog.get_categories.return_value = {
            "data": [{"id": 1, "name": "Python", "slug": "python"}],
            "current_page": 1,
            "per_page": 50,
            "total": 111,
            "last_page": 3,
            "from": 1,
            "to": 50,
            "has_more_pages": True,
            "has_previous_page": False,
        }
        public_blog.get_posts.return_value = {
            "data": [{"slug": "post-1"}],
            "current_page": 2,
            "per_page": 50,
            "total": 60,
            "last_page": 2,
            "from": 51,
            "to": 60,
            "has_more_pages": False,
            "has_previous_page": True,
        }
        public_app.container.instance(BlogService, public_blog)

        async with TestClient(public_app) as public_client:
            pub_cat_res = await public_client.get("/v1/api/blog/categories")
            self.assertEqual(pub_cat_res.status_code, 200)
            self.assertEqual(pub_cat_res.json()["data"]["per_page"], 50)
            public_blog.get_categories.assert_awaited_with(page=1, per_page=50)

            pub_cat_page2 = await public_client.get("/v1/api/blog/categories?page=2&per_page=50")
            self.assertEqual(pub_cat_page2.status_code, 200)
            public_blog.get_categories.assert_awaited_with(page=2, per_page=50)

            pub_posts_res = await public_client.get(
                "/v1/api/blog/posts?page=2&category=python&search=rag"
            )
            self.assertEqual(pub_posts_res.status_code, 200)
            self.assertEqual(pub_posts_res.json()["data"]["per_page"], 50)
            public_blog.get_posts.assert_awaited_with(
                category="python",
                search="rag",
                page=2,
                per_page=50,
            )
