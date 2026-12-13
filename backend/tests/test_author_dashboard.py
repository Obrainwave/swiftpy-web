from __future__ import annotations

import unittest
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import AsyncMock, Mock, patch

from swiftpy import Application, NotFoundError, ValidationError
from swiftpy.http.request import Request
from swiftpy.http.response import json_response
from swiftpy.testing.http_client import TestClient
from swiftpy.validation.rules.exists import ExistsRule
from swiftpy.validation.rules.unique import UniqueRule

from app.helpers.helpers import serialize_auth_user
from app.http.controllers.author.dashboard_controller import DashboardController
from app.http.controllers.author.post_controller import PostController
from app.http.controllers.author.profile_controller import ProfileController
from app.http.middleware.author_middleware import AuthorMiddleware
from app.models.author import Author
from app.models.blog_post import BlogPost
from app.models.user import User
from app.repositories.author.author_dashboard_repository import AuthorDashboardRepository
from app.repositories.blog_repository import BlogRepository
from app.services.author.author_dashboard_service import AuthorDashboardService
from app.services.author.author_post_service import AuthorPostService
from app.services.author.author_profile_service import AuthorProfileService
from app.services.blog_schedule_service import (
    normalize_post_scheduling,
    publish_due_scheduled_posts,
)


class AuthorDashboardBackendTests(unittest.IsolatedAsyncioTestCase):
    async def test_author_middleware_rejects_unauthenticated_and_non_authors(self) -> None:
        middleware = AuthorMiddleware()
        next_handler = AsyncMock(return_value=json_response({"ok": True}))

        async def _receive() -> dict[str, Any]:
            return {"type": "http.request", "body": b"", "more_body": False}

        request = Request(
            scope={"type": "http", "method": "GET", "path": "/v1/author/dashboard"},
            receive=_receive,
        )

        anon_auth = Mock()
        anon_auth.check.return_value = False
        with patch("app.http.middleware.author_middleware.auth", return_value=anon_auth):
            res_unauth = await middleware.handle(request, next_handler)
        self.assertEqual(res_unauth.status_code, 401)
        next_handler.assert_not_awaited()

        user_auth = Mock()
        user_auth.check.return_value = True
        user_auth.user.return_value = Mock(id=21)
        with (
            patch("app.http.middleware.author_middleware.auth", return_value=user_auth),
            patch(
                "app.http.middleware.author_middleware.Author.where",
                return_value=Mock(first=AsyncMock(return_value=None)),
            ),
        ):
            res_forbidden = await middleware.handle(request, next_handler)
        self.assertEqual(res_forbidden.status_code, 403)
        next_handler.assert_not_awaited()

        author_record = Author(user_id=21, name="Ada", display_name="Ada L.", specialty="Python", bio="Author")
        author_record.force_fill(id=4)
        with (
            patch("app.http.middleware.author_middleware.auth", return_value=user_auth),
            patch(
                "app.http.middleware.author_middleware.Author.where",
                return_value=Mock(first=AsyncMock(return_value=author_record)),
            ),
        ):
            res_ok = await middleware.handle(request, next_handler)
        self.assertEqual(res_ok.status_code, 200)
        self.assertIs(request.state["author"], author_record)
        next_handler.assert_awaited_once()

    async def test_author_post_service_enforces_ownership(self) -> None:
        service = AuthorPostService()
        with patch.object(
            service.repo, "get_author_post", new_callable=AsyncMock, return_value=None
        ):
            with self.assertRaises(NotFoundError):
                await service.get_post(10, 999)
            with self.assertRaises(NotFoundError):
                await service.update_post(10, 999, {"title": "Hijack", "content": "Body"})
            with self.assertRaises(NotFoundError):
                await service.update_post_status(10, 999, {"status": "published"})
            with self.assertRaises(NotFoundError):
                await service.delete_post(10, 999)

    async def test_scheduling_validation_and_due_publication(self) -> None:
        now = datetime(2026, 12, 13, 12, 0, tzinfo=timezone.utc)
        with self.assertRaises(ValidationError):
            normalize_post_scheduling({"status": "scheduled", "scheduled_at": None}, now=now)

        with self.assertRaises(ValidationError):
            normalize_post_scheduling(
                {"status": "scheduled", "scheduled_at": (now - timedelta(hours=1)).isoformat()},
                now=now,
            )

        future_payload: dict[str, Any] = {
            "status": "scheduled",
            "scheduled_at": (now + timedelta(days=2)).isoformat(),
        }
        normalize_post_scheduling(future_payload, now=now)
        self.assertIsNone(future_payload["published_at"])
        self.assertIsInstance(future_payload["scheduled_at"], datetime)

        due_post = BlogPost(
            title="Scheduled Launch",
            slug="scheduled-launch",
            status="scheduled",
            scheduled_at=now - timedelta(minutes=5),
            published_at=None,
        )
        due_post.force_fill(id=55)

        fake_query = Mock()
        fake_query.where_not_null.return_value = fake_query
        fake_query.where.return_value = fake_query
        fake_query.get = AsyncMock(return_value=[due_post])
        with (
            patch.object(due_post, "save", new_callable=AsyncMock) as mock_due_save,
            patch("app.services.blog_schedule_service.BlogPost.where", return_value=fake_query),
        ):
            published_count = await publish_due_scheduled_posts(now=now)
            mock_due_save.assert_awaited_once()

        self.assertEqual(published_count, 1)
        self.assertEqual(due_post.status, "published")
        self.assertEqual(due_post.published_at, now - timedelta(minutes=5))

    async def test_author_self_profile_strips_privileged_fields(self) -> None:
        author = Author(
            user_id=7,
            name="Original",
            display_name="Original",
            specialty="Core",
            bio="Original bio",
            is_verified=False,
        )
        author.force_fill(id=3)

        user = User(name="Original", email="ada@example.com", username="ada", is_admin=False)
        user.force_fill(id=7)

        service = AuthorProfileService()
        author_where = Mock(first=AsyncMock(return_value=author))
        user_where = Mock(first=AsyncMock(return_value=user))
        with (
            patch.object(author, "save", new_callable=AsyncMock),
            patch.object(user, "save", new_callable=AsyncMock),
            patch("app.services.author.author_profile_service.Author.where", return_value=author_where),
            patch("app.services.author.author_profile_service.User.where", return_value=user_where),
        ):
            updated = await service.update_profile(
                7,
                {
                    "name": "Ada Lovelace",
                    "display_name": "Ada L.",
                    "specialty": "Systems",
                    "bio": "Updated bio",
                    "is_verified": True,
                    "is_admin": True,
                },
            )

        self.assertFalse(author.is_verified)
        self.assertFalse(updated["is_verified"])
        self.assertEqual(author.display_name, "Ada L.")

    async def test_serialize_auth_user_attaches_is_author_flag(self) -> None:
        user = User(name="Ada", email="ada@example.com", username="ada", is_admin=False)
        user.force_fill(id=8)
        author = Author(user_id=8, name="Ada", display_name="Ada", specialty="Python", bio="Bio", is_verified=True)
        author.force_fill(id=2)

        with patch(
            "app.models.author.Author.where",
            return_value=Mock(first=AsyncMock(return_value=author)),
        ):
            with_author = await serialize_auth_user(user)
        self.assertTrue(with_author["is_author"])
        self.assertEqual(with_author["author"]["display_name"], "Ada")

        with patch(
            "app.models.author.Author.where",
            return_value=Mock(first=AsyncMock(return_value=None)),
        ):
            without_author = await serialize_auth_user(user)
        self.assertFalse(without_author["is_author"])
        self.assertIsNone(without_author["author"])

    async def test_author_studio_routes_dispatch(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        dashboard_svc = AsyncMock(spec=AuthorDashboardService)
        post_svc = AsyncMock(spec=AuthorPostService)
        profile_svc = AsyncMock(spec=AuthorProfileService)

        dashboard_svc.get_dashboard_overview.return_value = {
            "author": {"id": 1, "display_name": "Ada"},
            "stats": {"total_posts": 1, "total_reads": 120, "total_likes": 5, "total_bookmarks": 2, "total_comments": 1, "followers_count": 3},
            "counts": {"all": 1, "published": 1, "draft": 0, "scheduled": 0, "archived": 0},
            "posts": {"data": [{"id": 10, "title": "Hello"}], "current_page": 1, "last_page": 1, "total": 1},
        }
        dashboard_svc.get_analytics.return_value = {"days": 30, "stats": {}, "daily_reads": [], "top_posts": [], "devices": [], "browsers": [], "referrers": []}
        dashboard_svc.get_followers.return_value = {"data": [], "current_page": 1, "last_page": 1, "total": 0}
        dashboard_svc.get_notifications.return_value = []
        post_svc.update_post_status.return_value = {"id": 10, "status": "published"}
        profile_svc.update_settings.return_value = {"notify_comments": False, "notify_followers": True}

        app.container.instance(AuthorDashboardService, dashboard_svc)
        app.container.instance(AuthorPostService, post_svc)
        app.container.instance(AuthorProfileService, profile_svc)

        app.get("/v1/author/dashboard", DashboardController.dashboard)
        app.get("/v1/author/analytics", DashboardController.analytics)
        app.get("/v1/author/followers", DashboardController.followers)
        app.get("/v1/author/notifications", DashboardController.notifications)
        app.patch("/v1/author/posts/{post_id}/status", PostController.update_status)
        app.put("/v1/author/settings", ProfileController.update_settings)

        fake_auth = Mock()
        fake_auth.user.return_value = Mock(id=21)
        for rule in (ExistsRule, UniqueRule):
            mocked = patch.object(rule, "validate", new_callable=AsyncMock, return_value=True)
            mocked.start()
            self.addCleanup(mocked.stop)

        with (
            patch("app.http.controllers.author.dashboard_controller.auth", return_value=fake_auth),
            patch("app.http.controllers.author.post_controller.auth", return_value=fake_auth),
            patch("app.http.controllers.author.profile_controller.auth", return_value=fake_auth),
        ):
            async with TestClient(app) as client:
                dash = await client.get("/v1/author/dashboard?status=draft&sort=popular&search=swift")
                self.assertEqual(dash.status_code, 200)
                dashboard_svc.get_dashboard_overview.assert_awaited_once_with(
                    21, page=1, per_page=10, search="swift", status="draft", sort="popular"
                )

                analytics = await client.get("/v1/author/analytics?days=7")
                self.assertEqual(analytics.status_code, 200)
                dashboard_svc.get_analytics.assert_awaited_once_with(21, days=7)

                status_res = await client.patch(
                    "/v1/author/posts/10/status", json={"status": "published"}
                )
                self.assertEqual(status_res.status_code, 200)
                post_svc.update_post_status.assert_awaited_once_with(
                    21, 10, {"status": "published"}
                )

                settings_res = await client.put(
                    "/v1/author/settings",
                    json={"notify_comments": False, "notify_followers": True},
                )
                self.assertEqual(settings_res.status_code, 200)
                profile_svc.update_settings.assert_awaited_once_with(
                    21, {"notify_comments": False, "notify_followers": True}
                )

    async def test_author_follower_queries_use_schema_columns(self) -> None:
        repo = AuthorDashboardRepository()
        post = BlogPost(title="Hello", slug="hello", views=42, status="published")
        post.force_fill(id=99)

        posts_query = Mock()
        posts_query.select.return_value = posts_query
        posts_query.get = AsyncMock(return_value=[post])

        zero_count_query = Mock(count=AsyncMock(return_value=0))
        follower_count_query = Mock(count=AsyncMock(return_value=3))
        follower_list_query = Mock()
        follower_list_query.with_.return_value = follower_list_query
        follower_list_query.order_by.return_value = follower_list_query
        follower_list_query.limit.return_value = follower_list_query
        follower_list_query.count = AsyncMock(return_value=0)
        follower_list_query.get = AsyncMock(return_value=[])
        follower_list_query.paginate = AsyncMock(return_value="PAGINATED")

        with (
            patch(
                "app.repositories.author.author_dashboard_repository.BlogPost.where",
                return_value=posts_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.BlogPostLike.where_in",
                return_value=zero_count_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.BlogPostBookmark.where_in",
                return_value=zero_count_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.BlogComment.where_in",
                return_value=follower_list_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.BlogPostView.where_in",
                return_value=zero_count_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.AuthorFollower.where",
                return_value=follower_count_query,
            ) as mock_follower_where,
        ):
            overview = await repo.get_dashboard_overview_data(21, author_id=4)
            mock_follower_where.assert_called_once_with("author_id", 4)
            self.assertEqual(overview["stats"]["followers_count"], 3)
            self.assertEqual(overview["stats"]["post_views"], 42)

        with patch(
            "app.repositories.author.author_dashboard_repository.AuthorFollower.where",
            return_value=follower_list_query,
        ) as mock_paginated_where:
            paged = await repo.paginate_followers(4, page=1, per_page=20)
            mock_paginated_where.assert_called_once_with("author_id", 4)
            self.assertEqual(paged, "PAGINATED")

        with (
            patch(
                "app.repositories.author.author_dashboard_repository.BlogPost.where",
                return_value=posts_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.BlogComment.where_in",
                return_value=follower_list_query,
            ),
            patch(
                "app.repositories.author.author_dashboard_repository.AuthorFollower.where",
                return_value=follower_list_query,
            ) as mock_notif_where,
        ):
            await repo.get_notifications_data(21, author_id=4, limit=5)
            mock_notif_where.assert_called_once_with("author_id", 4)

        public_repo = BlogRepository()
        author = Author(user_id=21, name="Ada", display_name="Ada", specialty="Core", bio="Bio")
        author.force_fill(id=4)
        follow_lookup = Mock()
        follow_lookup.where.return_value = follow_lookup
        follow_lookup.first = AsyncMock(return_value=None)
        follow_count = Mock(count=AsyncMock(return_value=1))

        with (
            patch(
                "app.repositories.blog_repository.Author.where",
                return_value=Mock(first=AsyncMock(return_value=author)),
            ),
            patch(
                "app.repositories.blog_repository.AuthorFollower.where",
                side_effect=[follow_lookup, follow_count],
            ) as mock_toggle_where,
            patch(
                "app.repositories.blog_repository.AuthorFollower.create",
                new_callable=AsyncMock,
            ) as mock_follow_create,
        ):
            following, count = await public_repo.toggle_follow_author(
                21, follower_user_id=99
            )
            self.assertTrue(following)
            self.assertEqual(count, 1)
            self.assertEqual(mock_toggle_where.call_args_list[0].args, ("author_id", 4))
            follow_lookup.where.assert_called_once_with("user_id", 99)
            mock_follow_create.assert_awaited_once_with(
                {"author_id": 4, "user_id": 99}
            )
