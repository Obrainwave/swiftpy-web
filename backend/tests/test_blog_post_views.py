from __future__ import annotations

import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from swiftpy import Application
from swiftpy.queue.job import Job
from swiftpy.testing.http_client import TestClient

from app.jobs.record_blog_post_view_job import RecordBlogPostViewJob, parse_user_agent
from app.models.blog_post import BlogPost
from app.models.blog_post_view import BlogPostView
from app.services.blog_service import BlogService
from routes.api import router


class FakePost:
    id = 7

    def to_dict(self) -> dict[str, int]:
        return {"id": self.id}


class BlogPostViewTests(unittest.IsolatedAsyncioTestCase):
    async def test_post_request_queues_view_instead_of_recording_it(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(router)
        blog = AsyncMock(spec=BlogService)
        blog.get_post.return_value = FakePost()
        app.container.instance(BlogService, blog)

        with patch.object(RecordBlogPostViewJob, "dispatch", new_callable=AsyncMock) as dispatch:
            async with TestClient(app) as client:
                response = await client.get(
                    "/v1/api/blog/posts/post", headers={"User-Agent": "Mozilla/5.0 Firefox/120.0"}
                )
        self.assertEqual(response.status_code, 200)
        dispatch.assert_awaited_once()

    async def test_queue_failure_does_not_break_the_request(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(router)
        blog = AsyncMock(spec=BlogService)
        blog.get_post.return_value = FakePost()
        app.container.instance(BlogService, blog)

        with patch.object(
            RecordBlogPostViewJob, "dispatch", AsyncMock(side_effect=RuntimeError("redis down"))
        ):
            async with TestClient(app) as client:
                response = await client.get("/v1/api/blog/posts/post")
        self.assertEqual(response.status_code, 200)

    async def test_job_survives_serialization_and_records_view(self) -> None:
        job = RecordBlogPostViewJob(
            blog_post_id=7,
            user_id=None,
            ip_address="1.2.3.4",
            user_agent="Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36",
        )
        restored = Job.deserialize(job.serialize(allow_unsigned=True), allow_unsigned=True)
        self.assertIsInstance(restored, RecordBlogPostViewJob)

        create = AsyncMock()
        builder = MagicMock()
        builder.where_null.return_value = builder
        builder.update = AsyncMock()
        builder.increment = AsyncMock()
        with (
            patch.object(BlogPostView, "create", create),
            patch.object(BlogPost, "where", return_value=builder),
        ):
            await restored.handle()

        assert create.await_args is not None
        data = create.await_args.args[0]
        self.assertEqual(data["blog_post_id"], 7)
        self.assertEqual(data["ip_address"], "1.2.3.4")
        self.assertEqual(
            (data["device"], data["browser"], data["os"]), ("desktop", "Chrome", "Windows")
        )
        builder.increment.assert_awaited_once_with("views")

    def test_parse_user_agent_handles_missing_header(self) -> None:
        self.assertEqual(parse_user_agent(None), {"device": None, "browser": None, "os": None})
