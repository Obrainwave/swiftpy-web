from __future__ import annotations

from swiftpy import Request, ValidationError, ValidationException
from swiftpy.filesystem.exceptions import FileValidationError
from swiftpy.http.exceptions import HttpException
from swiftpy.http.response import Response
from swiftpy.validation import validate

from app.helpers.helpers import parse_pagination_params, success
from app.http.handler.exceptions import ServerInternalException
from app.http.requests.admin.doc_request import (
    DocCreateRequest,
    DocGroupCreateRequest,
    DocUpdateRequest,
    DocVersionCreateRequest,
)
from app.services.admin.doc_group_service import DocGroupService
from app.services.admin.doc_service import DocService
from app.services.admin.doc_version_service import DocVersionService
from app.services.admin.image_uploads import image_dimension_rules


def _parse_optional_positive_int(raw: str | None) -> int | None:
    clean = (raw or "").strip()
    if not clean or clean == "all":
        return None
    try:
        parsed = int(clean)
        return parsed if parsed >= 1 else None
    except ValueError:
        return None


class DocController:
    """Admin endpoints for documentation versions, groups, and content."""

    async def versions(self, service: DocVersionService) -> Response:
        versions = await service.get_doc_versions()
        return success("Documentation versions fetched successfully", versions)

    async def get_version(
        self, version_id: int, service: DocVersionService
    ) -> Response:
        version = await service.get_doc_version(version_id)
        return success("Documentation version fetched successfully", version)

    async def create_version(
        self, service: DocVersionService, form: DocVersionCreateRequest
    ) -> Response:
        try:
            version = await service.create_doc_version(form.validated())
            return success("Documentation version created successfully", version)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while creating the documentation version: {str(e)}"
            )

    async def update_version(
        self, request: Request, version_id: int, service: DocVersionService
    ) -> Response:
        try:
            validated = await request.validate(
                {
                    "version": f"required|str|unique:doc_versions,version,{version_id}",
                    "slug": f"nullable|str|unique:doc_versions,slug,{version_id}",
                    "sort_order": "nullable|int|min:0",
                    "description": "nullable|str",
                    "is_active": "nullable|bool",
                }
            )
            version = await service.update_doc_version(version_id, validated)
            return success("Documentation version updated successfully", version)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while updating the documentation version: {str(e)}"
            )

    async def delete_version(
        self, version_id: int, service: DocVersionService
    ) -> Response:
        try:
            result = await service.delete_doc_version(version_id)
            return success("Documentation version deleted successfully", result)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while deleting the documentation version: {str(e)}"
            )

    async def groups(self, request: Request, service: DocGroupService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        doc_version_id = _parse_optional_positive_int(
            request.query_params.get("doc_version_id")
        )
        groups = await service.paginate_doc_groups(
            page=page,
            per_page=per_page,
            search=search,
            doc_version_id=doc_version_id,
        )
        return success("Documentation groups fetched successfully", groups)

    async def get_group(self, group_id: int, service: DocGroupService) -> Response:
        group = await service.get_doc_group(group_id)
        return success("Documentation group fetched successfully", group)

    async def create_group(
        self, request: Request, service: DocGroupService, form: DocGroupCreateRequest
    ) -> Response:
        try:
            image = await request.file("image")
            group = await service.create_doc_group(form.validated(), image)
            return success("Documentation group created successfully", group)
        except (ValidationError, ValidationException, FileValidationError):
            raise
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while creating the documentation group: {str(e)}"
            )

    async def update_group(
        self, request: Request, group_id: int, service: DocGroupService
    ) -> Response:
        validated = (
            (
                await validate(
                    request,
                    {
                        "name": f"required|str|unique:doc_groups,name,{group_id}",
                        "slug": f"nullable|str|unique:doc_groups,slug,{group_id}",
                        "doc_version_id": "required|int|exists:doc_versions,id",
                        "parent_id": "nullable|int|exists:doc_groups,id",
                        "sort_order": "nullable|int|min:0",
                        "description": "nullable|str",
                        "subtitle": "required|str|max:200",
                        "icon": "required|str|max:64",
                        "example_link": "nullable|url",
                        "is_active": "nullable|bool",
                        **image_dimension_rules("image"),
                    },
                )
            )
            .raise_if_failed()
            .validated()
        )
        image = await request.file("image")
        group = await service.update_doc_group(group_id, validated, image)
        return success("Documentation group updated successfully", group)

    async def delete_group(self, group_id: int, service: DocGroupService) -> Response:
        try:
            group = await service.delete_doc_group(group_id)
            return success("Documentation group deleted successfully", group)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while deleting the documentation group: {str(e)}"
            )

    async def contents(self, request: Request, service: DocService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        doc_version_id = _parse_optional_positive_int(
            request.query_params.get("doc_version_id")
        )
        doc_group_id = _parse_optional_positive_int(
            request.query_params.get("doc_group_id")
        )
        docs = await service.paginate_docs(
            page=page,
            per_page=per_page,
            search=search,
            doc_version_id=doc_version_id,
            doc_group_id=doc_group_id,
        )
        return success("Documentation docs fetched successfully", docs)

    async def get_content(self, doc_id: int, service: DocService) -> Response:
        doc = await service.get_doc(doc_id)
        return success("Documentation content fetched successfully", doc)

    async def create_content(
        self, service: DocService, form: DocCreateRequest
    ) -> Response:
        try:
            doc = await service.create_doc(form.validated())
            return success("Documentation doc created successfully", doc)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while creating the documentation doc: {str(e)}"
            )

    async def update_content(
        self, doc_id: int, form: DocUpdateRequest, service: DocService
    ) -> Response:
        try:
            doc = await service.update_doc(doc_id, form.validated())
            return success("Documentation doc updated successfully", doc)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while updating the documentation doc: {str(e)}"
            )

    async def delete_content(self, doc_id: int, service: DocService) -> Response:
        try:
            result = await service.delete_doc(doc_id)
            return success("Documentation doc deleted successfully", result)
        except HttpException as e:
            raise ServerInternalException(
                f"An error occurred while deleting the documentation doc: {str(e)}"
            )

    async def upload_media(self, request: Request, service: DocService) -> Response:
        validated = await request.validate(image_dimension_rules())
        image = await request.file("image")
        uploaded = await service.upload_editor_image(
            image,
            width=validated.get("width"),
            height=validated.get("height"),
        )
        return success("Documentation image uploaded successfully", uploaded)
