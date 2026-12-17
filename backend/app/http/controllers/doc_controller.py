from __future__ import annotations

from app.helpers.helpers import success
from app.services.doc_service import DocService
from swiftpy import Request
from swiftpy.http.response import Response


class DocController:

    async def versions(self, service: DocService) -> Response:
        versions = await service.get_doc_versions()

        return success("Doc versions fetched successfully", versions)

    async def version(self, slug: str, service: DocService) -> Response:
        version = await service.get_doc_version_by_slug(slug)

        return success("Doc version fetched successfully", version)

    async def groups(self, service: DocService) -> Response:
        groups = await service.get_doc_groups()

        return success("Doc groups fetched successfully", groups)

    async def group(self, slug: str, service: DocService) -> Response:
        group = await service.get_doc_group_by_slug(slug)

        return success("Doc group fetched successfully", group)

    async def groups_by_version(self, version_id: int, service: DocService) -> Response:
        groups = await service.get_doc_groups_by_version(version_id)

        return success("Doc groups fetched successfully", groups)

    async def docs(self, service: DocService) -> Response:
        docs = await service.get_docs()

        return success("Docs fetched successfully", docs)

    async def doc(self, slug: str, request: Request, service: DocService) -> Response:
        group_slug = (request.query_params.get("group") or "").strip() or None
        doc = await service.get_doc_by_slug(slug, group_slug=group_slug)

        return success("Doc fetched successfully", doc)

    async def docs_by_group(self, group_id: int, service: DocService) -> Response:
        docs = await service.get_docs_by_group(group_id)

        return success("Docs fetched successfully", docs)

    async def docs_by_version(self, version_id: int, service: DocService) -> Response:
        docs = await service.get_docs_by_version(version_id)

        return success("Docs fetched successfully", docs)