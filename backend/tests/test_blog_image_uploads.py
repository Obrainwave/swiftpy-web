from __future__ import annotations

import io
import tempfile
import unittest
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, patch

from PIL import Image as PilImage
from swiftpy import Image, NotFoundError, ValidationError, ValidationException
from swiftpy.filesystem import Storage, UploadedFile
from swiftpy.filesystem.exceptions import FileTooLargeError, FileValidationError
from swiftpy.http.request import Request
from swiftpy.validation.rules.exists import ExistsRule
from swiftpy.validation.rules.unique import UniqueRule
from swiftpy.validation.validator import validate

from app.http.requests.admin.author_request import (
    AuthorCreateRequest,
    AuthorUpdateRequest,
)
from app.http.requests.admin.blog_request import (
    BlogCategoryCreateRequest,
    BlogPostCreateRequest,
    BlogPostUpdateRequest,
)
from app.models.author import Author
from app.models.blog_category import BlogCategory
from app.models.blog_post import BlogPost
from app.services.admin.author_service import AuthorService
from app.services.admin.blog_category_service import BlogCategoryService
from app.services.admin.blog_post_service import BlogPostService


def _make_category(payload: dict[str, Any]) -> BlogCategory:
    return BlogCategory(image=payload.get("image"))


def _make_post(payload: dict[str, Any]) -> BlogPost:
    return BlogPost(thumbnail=payload.get("thumbnail"), image=payload.get("image"))


def _update_post(_post_id: int, payload: dict[str, Any]) -> BlogPost:
    return _make_post(payload)


def _update_author(_author_id: int, payload: dict[str, Any]) -> Author:
    return Author(display_picture=payload.get("display_picture"))


def make_raster_bytes(
    *,
    fmt: str = "PNG",
    size: tuple[int, int] = (40, 20),
    color: str = "navy",
) -> bytes:
    buf = io.BytesIO()
    mode = "RGBA" if fmt in {"PNG", "WEBP"} else "RGB"
    PilImage.new(mode, size, color).save(buf, format=fmt)
    return buf.getvalue()


class BlogImageUploadTests(unittest.IsolatedAsyncioTestCase):
    def upload(
        self,
        content: bytes,
        filename: str = "image.png",
        content_type: str = "image/png",
    ) -> UploadedFile:
        file = tempfile.SpooledTemporaryFile()
        file.write(content)
        file.seek(0)
        self.addCleanup(file.close)
        return UploadedFile(file, filename, content_type, len(content))

    def raster_upload(
        self,
        *,
        fmt: str = "PNG",
        size: tuple[int, int] = (40, 20),
        ext: str | None = None,
    ) -> UploadedFile:
        ext_map = {
            "PNG": ("png", "image/png"),
            "JPEG": ("jpg", "image/jpeg"),
            "GIF": ("gif", "image/gif"),
            "WEBP": ("webp", "image/webp"),
        }
        default_ext, mime = ext_map[fmt]
        chosen_ext = ext or default_ext
        return self.upload(
            make_raster_bytes(fmt=fmt, size=size),
            filename=f"sample.{chosen_ext}",
            content_type=mime,
        )

    def png(self, size: tuple[int, int] = (40, 20)) -> UploadedFile:
        return self.raster_upload(fmt="PNG", size=size)

    async def read_stored_webp_info(self, path: str) -> tuple[str, tuple[int, int]]:
        raw = await Storage.disk("public").read(path)
        with PilImage.open(io.BytesIO(raw)) as decoded:
            return (decoded.format or "", decoded.size)

    async def test_category_converts_all_formats_to_webp_and_keeps_original_size_by_default(
        self,
    ) -> None:
        disk = Storage.disk("public")
        for fmt in ("PNG", "JPEG", "GIF", "WEBP"):
            with self.subTest(fmt=fmt):
                service = BlogCategoryService()
                data: dict[str, Any] = {"name": "Guides", "slug": f"guides-{fmt.lower()}"}

                with patch.object(
                    service.repo,
                    "create_blog_category",
                    new_callable=AsyncMock,
                    side_effect=_make_category,
                ) as mock_create:
                    created = await service.create_blog_category(
                        data, self.raster_upload(fmt=fmt, size=(48, 24))
                    )
                    mock_create.assert_awaited_once()

                stored_path = created.image
                self.assertIsInstance(stored_path, str)
                assert isinstance(stored_path, str)
                self.addAsyncCleanup(disk.delete, stored_path)

                self.assertEqual(data, {"name": "Guides", "slug": f"guides-{fmt.lower()}"})
                self.assertTrue(stored_path.startswith("uploads/blog_categories/"))
                self.assertTrue(stored_path.endswith(".webp"))
                self.assertTrue(await disk.exists(stored_path))

                out_fmt, out_size = await self.read_stored_webp_info(stored_path)
                self.assertEqual(out_fmt, "WEBP")
                self.assertEqual(out_size, (48, 24))

    async def test_optional_dimensions_resize_or_preserve_size_and_strip_db_fields(
        self,
    ) -> None:
        disk = Storage.disk("public")
        cases: tuple[tuple[str, dict[str, Any], tuple[int, int]], ...] = (
            ("exact", {"width": 120, "height": 90}, (120, 90)),
            ("width_only", {"width": 80}, (80, 40)),
            ("height_only", {"height": 30}, (60, 30)),
            ("blank_strings", {"width": "", "height": "  "}, (40, 20)),
            ("omitted", {}, (40, 20)),
        )
        for label, dims, expected_size in cases:
            with self.subTest(case=label):
                service = BlogCategoryService()
                with patch.object(
                    service.repo,
                    "create_blog_category",
                    new_callable=AsyncMock,
                    side_effect=_make_category,
                ) as mock_create:
                    created = await service.create_blog_category(
                        {"name": "Docs", "slug": "docs", **dims},
                        self.png(size=(40, 20)),
                    )
                    saved_payload: dict[str, Any] = mock_create.call_args.args[0]

                stored_path = created.image
                self.assertIsInstance(stored_path, str)
                assert isinstance(stored_path, str)
                self.addAsyncCleanup(disk.delete, stored_path)

                self.assertNotIn("width", saved_payload)
                self.assertNotIn("height", saved_payload)
                out_fmt, out_size = await self.read_stored_webp_info(stored_path)
                self.assertEqual(out_fmt, "WEBP")
                self.assertEqual(out_size, expected_size)

    async def test_post_uploads_both_files_as_webp_with_independent_dimensions_and_preserves_omitted(
        self,
    ) -> None:
        disk = Storage.disk("public")
        service = BlogPostService()

        with (
            patch.object(
                service.repo,
                "create_blog_post",
                new_callable=AsyncMock,
                side_effect=_make_post,
            ) as mock_create,
            patch.object(
                service.repo,
                "get_blog_post",
                new_callable=AsyncMock,
                return_value=BlogPost(image=None, thumbnail=None),
            ),
            patch.object(
                service.repo,
                "update_blog_post",
                new_callable=AsyncMock,
                side_effect=_update_post,
            ) as mock_update,
            patch(
                "app.services.admin.blog_post_service.auth",
                return_value=SimpleNamespace(user=lambda: SimpleNamespace(id=5)),
            ),
        ):
            created = await service.create_blog_post(
                {
                    "title": "Post",
                    "thumbnail_width": 64,
                    "thumbnail_height": 32,
                    "image_width": 100,
                },
                thumbnail=self.raster_upload(fmt="JPEG", size=(120, 60)),
                image=self.png(size=(80, 40)),
            )
            created_payload: dict[str, Any] = mock_create.call_args.args[0]

            thumb_path = created.thumbnail
            feature_path = created.image
            self.assertIsInstance(thumb_path, str)
            self.assertIsInstance(feature_path, str)
            assert isinstance(thumb_path, str)
            assert isinstance(feature_path, str)
            self.addAsyncCleanup(disk.delete, thumb_path)
            self.addAsyncCleanup(disk.delete, feature_path)

            self.assertTrue(thumb_path.startswith("uploads/blog_posts/thumbnails/"))
            self.assertTrue(thumb_path.endswith(".webp"))
            self.assertTrue(feature_path.startswith("uploads/blog_posts/"))
            self.assertTrue(feature_path.endswith(".webp"))
            for dim_key in (
                "thumbnail_width",
                "thumbnail_height",
                "image_width",
                "image_height",
            ):
                self.assertNotIn(dim_key, created_payload)

            self.assertEqual(await self.read_stored_webp_info(thumb_path), ("WEBP", (64, 32)))
            self.assertEqual(
                await self.read_stored_webp_info(feature_path), ("WEBP", (100, 50))
            )

            await service.update_blog_post(
                7, {"title": "Updated", "width": 500, "thumbnail_width": 200}
            )
            mock_update.assert_awaited_with(
                7, {"title": "Updated", "read_time": "0 secs", "is_featured": False}
            )
            updated_payload: dict[str, Any] = mock_update.call_args.args[1]
            self.assertNotIn("width", updated_payload)
            self.assertNotIn("thumbnail_width", updated_payload)

    async def test_author_display_picture_converts_to_webp_and_replaces_old_picture(
        self,
    ) -> None:
        disk = Storage.disk("public")
        old_path = (
            await Image.from_upload(self.png())
            .to_webp()
            .store_publicly("uploads/authors", disk="public")
        )
        self.assertIsInstance(old_path, str)
        assert isinstance(old_path, str)
        self.addAsyncCleanup(disk.delete, old_path)

        service = AuthorService()
        with (
            patch.object(
                service.repo,
                "get_author",
                new_callable=AsyncMock,
                return_value=Author(display_picture=old_path),
            ),
            patch.object(
                service.repo,
                "update_author",
                new_callable=AsyncMock,
                side_effect=_update_author,
            ),
        ):
            updated = await service.update_author(
                3,
                {"name": "Jane", "width": 96, "height": 96},
                display_picture=self.raster_upload(fmt="JPEG", size=(120, 80)),
            )

        new_path = updated.display_picture
        self.assertIsInstance(new_path, str)
        assert isinstance(new_path, str)
        self.addAsyncCleanup(disk.delete, new_path)

        self.assertTrue(new_path.startswith("uploads/authors/"))
        self.assertTrue(new_path.endswith(".webp"))
        self.assertFalse(await disk.exists(old_path))
        self.assertTrue(await disk.exists(new_path))
        self.assertEqual(await self.read_stored_webp_info(new_path), ("WEBP", (96, 96)))

    async def test_invalid_images_invalid_dimensions_and_missing_thumbnail_fail_before_storage(
        self,
    ) -> None:
        service = BlogPostService()
        with (
            patch.object(
                service.repo, "create_blog_post", new_callable=AsyncMock
            ) as mock_create,
            patch(
                "app.services.admin.blog_post_service.auth",
                return_value=SimpleNamespace(user=lambda: SimpleNamespace(id=1)),
            ),
        ):
            with self.assertRaises(ValidationError):
                await service.create_blog_post({"title": "Post"})

            with patch.object(
                Image, "store_publicly", new_callable=AsyncMock, return_value="mock.webp"
            ) as store:
                with self.assertRaises(FileValidationError):
                    await service.create_blog_post(
                        {"title": "Post"},
                        thumbnail=self.png(),
                        image=self.upload(b"fake"),
                    )
                with self.assertRaises(ValidationException):
                    await service.create_blog_post(
                        {"title": "Post"},
                        thumbnail=self.upload(b"\x89PNG\r\n\x1a\ncorrupt", "corrupt.png"),
                    )
                with self.assertRaises(ValidationException):
                    await service.create_blog_post(
                        {"title": "Post", "thumbnail_width": 0},
                        thumbnail=self.png(),
                    )
                with self.assertRaises(ValidationException):
                    await service.create_blog_post(
                        {"title": "Post", "thumbnail_width": 20000},
                        thumbnail=self.png(),
                    )
                store.assert_not_awaited()
            mock_create.assert_not_awaited()

    async def test_upload_size_limit(self) -> None:
        service = BlogCategoryService()
        header = b"\x89PNG\r\n\x1a\n"
        with (
            patch.object(
                service.repo,
                "create_blog_category",
                new_callable=AsyncMock,
                return_value=BlogCategory(image="ok.webp"),
            ),
            patch.object(
                Image, "store_publicly", new_callable=AsyncMock, return_value="ok.webp"
            ) as store,
        ):
            allowed = self.upload(make_raster_bytes(fmt="PNG"))
            await service.create_blog_category({}, allowed)
            store.assert_awaited_once()
            oversized = self.upload(header + b"\x00" * (2 * 1024 * 1024))
            with self.assertRaises(FileTooLargeError):
                await service.create_blog_category({}, oversized)
            self.assertEqual(store.await_count, 1)

    async def test_failed_update_removes_only_new_upload(self) -> None:
        service = BlogCategoryService()
        with (
            patch.object(
                service.repo,
                "get_blog_category",
                new_callable=AsyncMock,
                return_value=BlogCategory(image="uploads/blog_categories/old.webp"),
            ),
            patch.object(
                service.repo,
                "update_blog_category",
                new_callable=AsyncMock,
                side_effect=NotFoundError("missing"),
            ),
            patch.object(
                Image, "store_publicly", new_callable=AsyncMock, return_value="new.webp"
            ),
            patch("app.services.admin.blog_image_uploads.Storage.disk") as disk,
        ):
            disk.return_value.delete = AsyncMock(return_value=True)
            with self.assertRaises(NotFoundError):
                await service.update_blog_category(99, {}, self.png())
            disk.assert_called_once_with("public")
            disk.return_value.delete.assert_awaited_once_with("new.webp")

    async def test_replacing_category_image_deletes_old_file_after_update(self) -> None:
        service = BlogCategoryService()
        old_path = "uploads/blog_categories/old.png"
        updated_category = BlogCategory(image="uploads/blog_categories/new.webp")
        with (
            patch.object(
                service.repo,
                "get_blog_category",
                new_callable=AsyncMock,
                return_value=BlogCategory(image=old_path),
            ),
            patch.object(
                service.repo,
                "update_blog_category",
                new_callable=AsyncMock,
                return_value=updated_category,
            ) as mock_update,
            patch.object(
                Image,
                "store_publicly",
                new_callable=AsyncMock,
                return_value="uploads/blog_categories/new.webp",
            ),
            patch("app.services.admin.blog_image_uploads.Storage.disk") as disk,
        ):
            async def delete(path: str) -> bool:
                mock_update.assert_awaited_once()
                self.assertEqual(path, old_path)
                return True

            disk.return_value.delete = AsyncMock(side_effect=delete)
            self.assertIs(
                await service.update_blog_category(7, {}, self.png()),
                updated_category,
            )
            disk.return_value.delete.assert_awaited_once_with(old_path)

    async def test_replacements_remove_real_stored_files_and_keep_no_original(self) -> None:
        disk = Storage.disk("public")
        for kind, directory in (
            ("category", "uploads/blog_categories"),
            ("post", "uploads/blog_posts"),
        ):
            with self.subTest(kind=kind):
                old_path = (
                    await Image.from_upload(self.png())
                    .to_webp()
                    .store_publicly(directory, disk="public")
                )
                self.assertIsInstance(old_path, str)
                assert isinstance(old_path, str)
                self.addAsyncCleanup(disk.delete, old_path)

                if kind == "category":
                    category_service = BlogCategoryService()

                    async def update_category(
                        _record_id: int, payload: dict[str, Any]
                    ) -> BlogCategory:
                        self.assertTrue(await disk.exists(old_path))
                        self.addAsyncCleanup(disk.delete, payload["image"])
                        return BlogCategory(image=payload["image"])

                    with (
                        patch.object(
                            category_service.repo,
                            "get_blog_category",
                            new_callable=AsyncMock,
                            return_value=BlogCategory(image=old_path),
                        ),
                        patch.object(
                            category_service.repo,
                            "update_blog_category",
                            new_callable=AsyncMock,
                            side_effect=update_category,
                        ),
                    ):
                        updated_category = await category_service.update_blog_category(
                            7, {}, image=self.png()
                        )
                        new_path = updated_category.image
                else:
                    post_service = BlogPostService()

                    async def update_post(
                        _record_id: int, payload: dict[str, Any]
                    ) -> BlogPost:
                        self.assertTrue(await disk.exists(old_path))
                        self.addAsyncCleanup(disk.delete, payload["image"])
                        return BlogPost(image=payload["image"], thumbnail=None)

                    with (
                        patch.object(
                            post_service.repo,
                            "get_blog_post",
                            new_callable=AsyncMock,
                            return_value=BlogPost(image=old_path, thumbnail=None),
                        ),
                        patch.object(
                            post_service.repo,
                            "update_blog_post",
                            new_callable=AsyncMock,
                            side_effect=update_post,
                        ),
                    ):
                        updated_post = await post_service.update_blog_post(
                            7, {}, image=self.png()
                        )
                        new_path = updated_post.image

                self.assertIsInstance(new_path, str)
                assert isinstance(new_path, str)
                self.assertTrue(new_path.endswith(".webp"))
                self.assertFalse(await disk.exists(old_path))
                self.assertTrue(await disk.exists(new_path))

    async def test_second_storage_failure_cleans_up_first_file(self) -> None:
        service = BlogPostService()
        with (
            patch.object(
                service.repo, "create_blog_post", new_callable=AsyncMock
            ) as mock_create,
            patch(
                "app.services.admin.blog_post_service.auth",
                return_value=SimpleNamespace(user=lambda: SimpleNamespace(id=1)),
            ),
            patch.object(
                Image,
                "store_publicly",
                new_callable=AsyncMock,
                side_effect=["thumbnail.webp", OSError("storage failed")],
            ),
            patch("app.services.admin.blog_image_uploads.Storage.disk") as disk,
        ):
            disk.return_value.delete = AsyncMock(return_value=True)
            with self.assertRaisesRegex(OSError, "storage failed"):
                await service.create_blog_post({}, thumbnail=self.png(), image=self.png())
            disk.return_value.delete.assert_awaited_once_with("thumbnail.webp")
            mock_create.assert_not_awaited()

    async def test_request_rules_support_multipart_and_optional_image_dimensions(self) -> None:
        request = Request(
            {
                "method": "POST",
                "path": "/",
                "headers": [(b"content-type", b"multipart/form-data; boundary=test")],
            },
            None,
        )
        for request_class, fields in (
            (BlogCategoryCreateRequest, ("image",)),
            (BlogPostCreateRequest, ("thumbnail", "image")),
            (BlogPostUpdateRequest, ("thumbnail", "image")),
            (AuthorCreateRequest, ("display_picture",)),
            (AuthorUpdateRequest, ("display_picture",)),
        ):
            with self.subTest(request=request_class.__name__):
                rules = request_class(request=request).rules()
                for field in fields:
                    self.assertNotIn(field, rules)
                self.assertIn("width", rules)
                self.assertIn("height", rules)

        _, rules, messages = BlogPostCreateRequest.prepare_validation(request=request)
        with (
            patch.object(ExistsRule, "validate", new_callable=AsyncMock, return_value=True),
            patch.object(UniqueRule, "validate", new_callable=AsyncMock, return_value=True),
        ):
            result = await validate(
                {
                    "title": "Post",
                    "slug": "post",
                    "blog_category_id": 1,
                    "author_id": 1,
                    "excerpt": "Summary",
                    "content": "Content",
                    "thumbnail": self.png(),
                    "image": self.png(),
                    "thumbnail_width": "400",
                    "thumbnail_height": "",
                    "image_width": "1200",
                    "image_height": "630",
                },
                rules,
                messages=messages,
            )
        self.assertTrue(result.is_valid, result.errors)
        self.assertNotIn("thumbnail", result.validated_data)
        self.assertNotIn("image", result.validated_data)
        self.assertEqual(result.validated_data["thumbnail_width"], 400)
        self.assertEqual(result.validated_data["image_width"], 1200)
        self.assertEqual(result.validated_data["image_height"], 630)

        invalid = await validate(
            {"thumbnail": "keep.webp", "thumbnail_width": 0},
            BlogPostUpdateRequest().rules(),
        )
        self.assertIn("thumbnail_width", invalid.errors)
