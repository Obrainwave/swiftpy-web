from __future__ import annotations

import io
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from PIL import Image as PilImage
from swiftpy import Application, Image, NotFoundError
from swiftpy.auth import JWTGuard
from swiftpy.filesystem import Storage, UploadedFile
from swiftpy.http.middleware import Handler
from swiftpy.http.request import Request
from swiftpy.http.response import Response
from swiftpy.testing.http_client import TestClient, TestResponse
from swiftpy.validation.rules.exists import ExistsRule
from swiftpy.validation.rules.unique import UniqueRule
from swiftpy.validation.validator import validate

from app.http.middleware.admin_middleware import AdminMiddleware
from app.http.requests.admin.doc_request import (
    DocGroupCreateRequest,
    DocGroupUpdateRequest,
    DocUpdateRequest,
    DocVersionUpdateRequest,
)
from app.models.doc_group import DocGroup
from app.repositories.admin.doc_group_repository import (
    DocGroupRepository as AdminDocGroupRepository,
)
from app.repositories.doc_group_repository import DocGroupRepository
from app.repositories.doc_repository import DocRepository
from app.services.admin.doc_group_service import DocGroupService
from app.services.doc_service import DocService
from routes.admin import router as admin_router
from routes.api import router as api_router


class DocGroupBackendTests(unittest.IsolatedAsyncioTestCase):
    def upload(self, content: bytes, filename: str = "hero.png") -> UploadedFile:
        file = tempfile.SpooledTemporaryFile()
        file.write(content)
        self.addCleanup(file.close)
        return UploadedFile(file, filename, "image/png", len(content))

    def png(self, size: tuple[int, int] = (40, 20)) -> UploadedFile:
        buf = io.BytesIO()
        PilImage.new("RGBA", size, "teal").save(buf, format="PNG")
        return self.upload(buf.getvalue())

    async def test_group_requests_validate_icon_and_image(self) -> None:
        async def existing_id(rule: ExistsRule, field: str, value: object, data: object) -> bool:
            return value == 1

        async def unique_value(rule: UniqueRule, field: str, value: object, data: object) -> bool:
            return value != "duplicate"

        with (
            patch.object(ExistsRule, "validate", existing_id),
            patch.object(UniqueRule, "validate", unique_value),
        ):
            for req_cls in (DocGroupCreateRequest, DocGroupUpdateRequest):
                result = await validate(
                    {
                        "name": "Routing",
                        "subtitle": "Learn routing",
                        "slug": "routing",
                        "doc_version_id": 1,
                        "icon": "network",
                        "image": "uploads/doc_groups/routing.png",
                        "is_active": True,
                    },
                    req_cls().rules(),
                )
                self.assertTrue(result.is_valid, result.errors)

                invalid = await validate(
                    {
                        "name": "Routing",
                        "doc_version_id": 1,
                        "icon": "x" * 65,
                    },
                    req_cls().rules(),
                )
                self.assertIn("icon", invalid.errors)

    async def test_group_service_preserves_image_and_normalizes_icon(self) -> None:
        service = DocGroupService()
        existing = DocGroup(name="Routing", image="uploads/doc_groups/old.png", icon="network")
        existing.id = 3
        with (
            patch.object(
                service.repo,
                "get_doc_group",
                new_callable=AsyncMock,
                return_value=existing,
            ),
            patch.object(
                service.repo,
                "update_doc_group",
                new_callable=AsyncMock,
                return_value=existing,
            ) as mock_update,
        ):
            await service.update_doc_group(
                3,
                {"name": "Routing", "doc_version_id": 1, "icon": "  rocket  "},
                image=None,
            )
            mock_update.assert_awaited_once_with(
                3,
                {"name": "Routing", "doc_version_id": 1, "icon": "rocket"},
            )

    async def test_group_create_service_passes_subtitle_to_repository(self) -> None:
        service = DocGroupService()
        user = SimpleNamespace(id=7)
        with (
            patch.object(
                service.repo,
                "create_doc_group",
                new_callable=AsyncMock,
                return_value=DocGroup(name="Routing"),
            ) as mock_create,
            patch(
                "app.services.admin.doc_group_service.auth",
                return_value=SimpleNamespace(user=lambda: user),
            ),
        ):
            await service.create_doc_group(
                {"name": "Routing", "subtitle": "Learn routing", "icon": " network "}
            )
            mock_create.assert_awaited_once_with(
                {
                    "name": "Routing",
                    "subtitle": "Learn routing",
                    "icon": "network",
                    "image": None,
                    "created_by": 7,
                }
            )

    async def test_group_routes_accept_subtitle_in_json_and_multipart(self) -> None:
        async def allow(middleware: object, request: Request, next_handler: Handler) -> Response:
            return await next_handler(request)

        async def valid_rule(rule: object, field: str, value: object, data: object) -> bool:
            return True

        app = Application(config={}, auto_discover_providers=False)
        app.include_router(admin_router)
        service = AsyncMock(spec=DocGroupService)
        service.create_doc_group.return_value = {"id": 2}
        service.update_doc_group.return_value = {"id": 2}
        app.container.instance(DocGroupService, service)
        payload = {
            "name": "Routing",
            "doc_version_id": 1,
            "subtitle": "Learn routing",
            "icon": "network",
        }
        boundary = "----SubtitleTest"
        multipart = b""
        for key, value in payload.items():
            multipart += (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{key}"\r\n\r\n'
                f"{value}\r\n"
            ).encode()
        multipart += (
            f"--{boundary}\r\n"
            'Content-Disposition: form-data; name="image"; filename="hero.png"\r\n'
            "Content-Type: image/png\r\n\r\n"
        ).encode() + b"\x89PNG\r\n\x1a\n" + b"\x00" * 24 + f"\r\n--{boundary}--\r\n".encode()

        with (
            patch.object(JWTGuard, "handle", allow),
            patch.object(AdminMiddleware, "handle", allow),
            patch.object(UniqueRule, "validate", valid_rule),
            patch.object(ExistsRule, "validate", valid_rule),
        ):
            async with TestClient(app) as client:
                multipart_headers = {"content-type": f"multipart/form-data; boundary={boundary}"}

                def assert_subtitle(response: TestResponse, *, is_create: bool) -> None:
                    self.assertEqual(response.status_code, 200, response.text)
                    await_args = (
                        service.create_doc_group.await_args
                        if is_create
                        else service.update_doc_group.await_args
                    )
                    assert await_args is not None
                    args = await_args.args if is_create else await_args.args[1:]
                    self.assertEqual(args[0]["subtitle"], "Learn routing")

                for is_create, method, path in (
                    (True, client.post, "/v1/admin/docs/groups/create"),
                    (False, client.put, "/v1/admin/docs/groups/2/update"),
                ):
                    assert_subtitle(await method(path, json=payload), is_create=is_create)
                    assert_subtitle(
                        await method(path, data=multipart, headers=multipart_headers),
                        is_create=is_create,
                    )

                for method, path in (
                    (client.post, "/v1/admin/docs/groups/create"),
                    (client.put, "/v1/admin/docs/groups/2/update"),
                ):
                    for value in ("", "x" * 201):
                        response = await method(path, json={**payload, "subtitle": value})
                        self.assertEqual(response.status_code, 422, response.text)

    async def test_group_service_replaces_old_uploaded_image(self) -> None:
        service = DocGroupService()
        existing = DocGroup(name="Database", image="uploads/doc_groups/old.png", icon="database")
        existing.id = 4
        mock_disk = MagicMock()
        mock_disk.delete = AsyncMock(return_value=True)

        with (
            patch.object(
                service.repo,
                "get_doc_group",
                new_callable=AsyncMock,
                return_value=existing,
            ),
            patch.object(
                service.repo,
                "update_doc_group",
                new_callable=AsyncMock,
                return_value=existing,
            ) as mock_update,
            patch.object(Image, "store_publicly", new_callable=AsyncMock, return_value="uploads/doc_groups/new.webp"),
            patch.object(Storage, "disk", return_value=mock_disk),
        ):
            await service.update_doc_group(
                4,
                {"name": "Database", "doc_version_id": 1, "icon": "database", "width": 200},
                image=self.png(),
            )

            mock_update.assert_awaited_once_with(
                4,
                {
                    "name": "Database",
                    "doc_version_id": 1,
                    "icon": "database",
                    "image": "uploads/doc_groups/new.webp",
                },
            )
        mock_disk.delete.assert_awaited_once_with("uploads/doc_groups/old.png")

    async def test_admin_group_repository_update_calls_model_update(self) -> None:
        repo = AdminDocGroupRepository()
        existing = DocGroup(
            name="Routing",
            slug="routing",
            doc_version_id=1,
            parent_id=None,
            description="Desc",
            example_link=None,
            icon="network",
            image="uploads/doc_groups/keep.png",
            sort_order=2,
            is_active=True,
        )
        existing.id = 5
        query = MagicMock()
        query.first = AsyncMock(return_value=existing)
        with (
            patch.object(existing, "update", new_callable=AsyncMock) as mock_update,
            patch.object(DocGroup, "where", return_value=query),
        ):
            payload = {"name": "Routing Updated", "icon": "zap"}
            updated = await repo.update_doc_group(5, payload)
            mock_update.assert_awaited_once_with(payload)
        self.assertIs(updated, existing)

    async def test_public_repositories_use_correct_foreign_key_columns(self) -> None:
        group_repo = DocGroupRepository()
        chain = MagicMock()
        chain.with_.return_value = chain
        chain.where.return_value = chain
        chain.order_by.return_value = chain
        chain.get = AsyncMock(return_value=[])
        group_repo.model = MagicMock()
        group_repo.model.where.return_value = chain

        await group_repo.get_doc_groups_by_version(2)
        chain.where.assert_called_with("doc_version_id", 2)

        doc_repo = DocRepository()
        doc_chain = MagicMock()
        doc_chain.with_.return_value = doc_chain
        doc_chain.where.return_value = doc_chain
        doc_chain.order_by.return_value = doc_chain
        doc_chain.get = AsyncMock(return_value=[])
        doc_repo.model = MagicMock()
        doc_repo.model.where.return_value = doc_chain

        await doc_repo.get_docs_by_group(3)
        doc_chain.where.assert_called_with("doc_group_id", 3)
        await doc_repo.get_docs_by_version(2)
        doc_chain.where.assert_called_with("doc_version_id", 2)

    async def test_public_docs_routes_and_storage_guard(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(api_router)
        service = AsyncMock(spec=DocService)
        service.get_doc_versions.return_value = [
            {"id": 2, "version": "1.0.0", "slug": "version-1.0.0"}
        ]
        service.get_doc_groups.return_value = [
            {
                "id": 10,
                "name": "Routing",
                "slug": "routing",
                "doc_version_id": 2,
                "icon": "network",
                "image": "uploads/doc_groups/routing.png",
                "docs": [{"id": 1, "title": "Introduction", "slug": "introduction"}],
            }
        ]
        service.read_public_upload.return_value = (b"PNGDATA", "image/png")
        app.container.instance(DocService, service)

        async with TestClient(app) as client:
            versions_res = await client.get("/v1/api/docs/versions")
            self.assertEqual(versions_res.status_code, 200)
            self.assertEqual(versions_res.json()["data"][0]["slug"], "version-1.0.0")

            groups_res = await client.get("/v1/api/docs/groups")
            self.assertEqual(groups_res.status_code, 200)
            body = groups_res.json()
            self.assertTrue(body["status"])
            self.assertEqual(body["data"][0]["icon"], "network")
            self.assertEqual(
                body["data"][0]["docs"][0]["title"], "Introduction"
            )

            img_res = await client.get("/v1/api/storage/doc_groups/routing.png")
            self.assertEqual(img_res.status_code, 200)
            self.assertEqual(img_res.headers.get("content-type"), "image/png")

        real_service = DocService()
        with self.assertRaises(NotFoundError):
            await real_service.read_public_upload("private_secret", "a.png")
        with self.assertRaises(NotFoundError):
            await real_service.read_public_upload("doc_groups", "../secret.png")

    async def test_admin_editor_media_upload_and_public_serving(self) -> None:
        from app.services.admin.doc_service import DocService as AdminDocService

        async def allow(
            middleware: object, request: Request, next_handler: Handler
        ) -> Response:
            return await next_handler(request)

        tmp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(tmp_dir.cleanup)

        app = Application(
            config={
                "filesystems": {
                    "default": "local",
                    "disks": {
                        "local": {
                            "driver": "local",
                            "root": tmp_dir.name,
                            "visibility": "private",
                        },
                        "public": {
                            "driver": "local",
                            "root": tmp_dir.name,
                            "url": "/storage",
                            "visibility": "public",
                        },
                    },
                }
            },
            auto_discover_providers=False,
        )
        app.include_router(admin_router)
        app.include_router(api_router)

        admin_service = AdminDocService()
        app.container.instance(AdminDocService, admin_service)

        with (
            patch.object(JWTGuard, "handle", allow),
            patch.object(AdminMiddleware, "handle", allow),
        ):
            boundary = "----SwiftPyTestBoundary7d9f2a"
            png_buf = io.BytesIO()
            PilImage.new("RGBA", (60, 30), "blue").save(png_buf, format="PNG")
            png_bytes = png_buf.getvalue()
            multipart_body = (
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="width"\r\n\r\n'
                "30\r\n"
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="height"\r\n\r\n'
                "15\r\n"
                f"--{boundary}\r\n"
                'Content-Disposition: form-data; name="image"; filename="diagram.png"\r\n'
                "Content-Type: image/png\r\n\r\n"
            ).encode("utf-8") + png_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

            async with TestClient(app) as client:
                missing_res = await client.post("/v1/admin/docs/media/upload")
                self.assertEqual(missing_res.status_code, 422, missing_res.text)

                ok_res = await client.post(
                    "/v1/admin/docs/media/upload",
                    data=multipart_body,
                    headers={"content-type": f"multipart/form-data; boundary={boundary}"},
                )
                self.assertEqual(ok_res.status_code, 200, ok_res.text)
                body = ok_res.json()
                self.assertTrue(body["status"])
                stored_path = body["data"]["path"]
                self.assertTrue(stored_path.startswith("uploads/doc_contents/"))
                self.assertTrue(stored_path.endswith(".webp"))
                self.assertEqual(
                    body["data"]["url"],
                    f"/api/{stored_path.replace('uploads/', 'storage/', 1)}",
                )

                filename = stored_path.split("/")[-1]
                serve_res = await client.get(f"/v1/api/storage/doc_contents/{filename}")
                self.assertEqual(serve_res.status_code, 200)
                self.assertEqual(serve_res.headers.get("content-type"), "image/webp")
                with PilImage.open(io.BytesIO(serve_res.body)) as rendered:
                    self.assertEqual(rendered.format, "WEBP")
                    self.assertEqual(rendered.size, (30, 15))

    async def test_update_requests_ignore_current_record_id(self) -> None:
        async def allow(
            middleware: object, request: Request, next_handler: Handler
        ) -> Response:
            return await next_handler(request)

        seen_unique_checks: list[tuple[str, str, object, object]] = []

        async def track_unique(
            rule: UniqueRule, field: str, value: object, data: object
        ) -> bool:
            seen_unique_checks.append(
                (rule.table, rule.column, str(rule.ignore_id), value)
            )
            return value != "taken-by-other"

        async def existing_fk(
            rule: ExistsRule, field: str, value: object, data: object
        ) -> bool:
            return True

        app = Application(config={}, auto_discover_providers=False)
        app.include_router(admin_router)
        group_service = AsyncMock(spec=DocGroupService)
        group_service.update_doc_group.return_value = {"id": 2, "name": "Get Started yyy"}
        app.container.instance(DocGroupService, group_service)

        with (
            patch.object(JWTGuard, "handle", allow),
            patch.object(AdminMiddleware, "handle", allow),
            patch.object(UniqueRule, "validate", track_unique),
            patch.object(ExistsRule, "validate", existing_fk),
        ):
            async with TestClient(app) as client:
                ok_res = await client.put(
                    "/v1/admin/docs/groups/2/update",
                    json={
                        "name": "Get Started yyy",
                        "slug": "get-startediuuy",
                        "doc_version_id": 2,
                        "parent_id": None,
                        "description": "Updated",
                        "subtitle": "Learn routing",
                        "sort_order": 1,
                        "icon": "book-open",
                        "example_link": "https://swiftpy.net/docs",
                        "is_active": True,
                    },
                )
                self.assertEqual(ok_res.status_code, 200, ok_res.text)

                dup_res = await client.put(
                    "/v1/admin/docs/groups/2/update",
                    json={
                        "name": "taken-by-other",
                        "slug": "taken-by-other",
                        "doc_version_id": 2,
                        "icon": "book-open",
                        "subtitle": "Learn routing",
                    },
                )
                self.assertEqual(dup_res.status_code, 422, dup_res.text)

        self.assertIn(("doc_groups", "name", "2", "Get Started yyy"), seen_unique_checks)
        self.assertIn(("doc_groups", "slug", "2", "get-startediuuy"), seen_unique_checks)
        self.assertIn(("doc_groups", "name", "2", "taken-by-other"), seen_unique_checks)

        version_rules = DocVersionUpdateRequest(
            request=Request(
                {
                    "method": "PUT",
                    "path": "/v1/admin/docs/versions/7/update",
                    "headers": [],
                },
                None,
            )
        ).rules()
        self.assertEqual(version_rules["version"][2].ignore_id, 7)
        self.assertEqual(version_rules["slug"][1].ignore_id, 7)

        doc_rules = DocUpdateRequest(
            request=Request(
                {
                    "method": "PUT",
                    "path": "/v1/admin/docs/contents/9/update",
                    "headers": [],
                },
                None,
            )
        ).rules()
        self.assertEqual(doc_rules["title"][2].ignore_id, 9)
        self.assertEqual(doc_rules["slug"][1].table, "docs")
        self.assertEqual(doc_rules["slug"][1].column, "slug")
        self.assertEqual(doc_rules["slug"][1].ignore_id, 9)
