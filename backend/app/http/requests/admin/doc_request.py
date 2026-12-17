from __future__ import annotations

import re
from typing import Any

import asyncpg
from swiftpy.core.container import get_container
from swiftpy.database.identifiers import validate_identifier
from swiftpy.database.pool import DatabasePool
from swiftpy.database.transaction import get_active_connection
from swiftpy.validation.form_request import FormRequest
from swiftpy.validation.rules.unique import UniqueRule

from app.services.admin.image_uploads import image_dimension_rules

_INT_STR_RE = re.compile(r"^[+-]?[0-9]+$")


class ScopedUniqueRule(UniqueRule):
    """Unique rule scoped to an additional foreign-key column on the same table."""

    rule_name = "unique"

    def __init__(
        self,
        table: str,
        column: str,
        scope_column: str,
        ignore_id: Any = None,
        id_column: str | None = None,
        pool: DatabasePool | None = None,
        case_insensitive: bool = False,
    ) -> None:
        super().__init__(
            table=table,
            column=column,
            ignore_id=ignore_id,
            id_column=id_column,
            pool=pool,
            case_insensitive=case_insensitive,
        )
        self.scope_column = validate_identifier(scope_column, param_name="column")

    def ignore(self, ignore_id: Any, id_column: str | None = None) -> ScopedUniqueRule:
        """Return a new ScopedUniqueRule ignoring the row identified by `ignore_id`."""
        next_id_col = (
            id_column
            if id_column is not None
            else (self.id_column if self._id_column_explicit else None)
        )
        return ScopedUniqueRule(
            table=self.table,
            column=self.column,
            scope_column=self.scope_column,
            ignore_id=ignore_id,
            id_column=next_id_col,
            pool=self.pool,
            case_insensitive=self.case_insensitive,
        )

    @staticmethod
    def _coerce_scope_int(raw: Any) -> int | None:
        if raw is None or isinstance(raw, bool):
            return None
        if isinstance(raw, int):
            return raw
        if isinstance(raw, str):
            stripped = raw.strip()
            if _INT_STR_RE.fullmatch(stripped):
                return int(stripped)
        return None

    async def _fetchval_scoped_unique(
        self,
        conn: Any,
        col_expr: str,
        val_param: str,
        value: Any,
        scope_value: int,
        *,
        use_savepoint: bool,
    ) -> Any:
        async def _run_one(query: str, *args: Any) -> Any:
            if use_savepoint and hasattr(conn, "transaction"):
                async with conn.transaction():
                    return await conn.fetchval(query, *args)
            return await conn.fetchval(query, *args)

        if self.ignore_id is None:
            query = (
                f'SELECT 1 FROM "{self.table}" '
                f'WHERE {col_expr} = {val_param} AND "{self.scope_column}" = $2 LIMIT 1'
            )
            return await _run_one(query, value, scope_value)

        query = (
            f'SELECT 1 FROM "{self.table}" '
            f'WHERE {col_expr} = {val_param} AND "{self.scope_column}" = $2 '
            f'AND "{self.id_column}" != $3 LIMIT 1'
        )
        if isinstance(self.ignore_id, str):
            stripped_ignore = self.ignore_id.strip()
            if _INT_STR_RE.fullmatch(stripped_ignore):
                try:
                    return await _run_one(
                        query, value, scope_value, int(stripped_ignore)
                    )
                except (asyncpg.DataError, TypeError):
                    return await _run_one(query, value, scope_value, self.ignore_id)

        try:
            return await _run_one(query, value, scope_value, self.ignore_id)
        except (asyncpg.DataError, TypeError):
            if isinstance(self.ignore_id, int) and not isinstance(self.ignore_id, bool):
                return await _run_one(query, value, scope_value, str(self.ignore_id))
            raise

    async def validate(self, field: str, value: Any, data: dict[str, Any]) -> bool:
        if value is None or value == "":
            return True

        scope_value = self._coerce_scope_int(data.get(self.scope_column))
        if scope_value is None:
            return True

        col_expr = (
            f'LOWER("{self.column}")' if self.case_insensitive else f'"{self.column}"'
        )
        val_param = "LOWER($1)" if self.case_insensitive else "$1"

        try:
            active_conn = get_active_connection()
            if active_conn is not None:
                row = await self._fetchval_scoped_unique(
                    active_conn,
                    col_expr,
                    val_param,
                    value,
                    scope_value,
                    use_savepoint=True,
                )
                return row is None

            active_pool = self.pool
            if active_pool is None:
                try:
                    container = get_container()
                    if container.has(DatabasePool):
                        active_pool = container.resolve(DatabasePool)
                except RuntimeError:
                    pass

            if active_pool is None:
                raise RuntimeError(
                    "DatabasePool is required for ScopedUniqueRule validation. Ensure it is registered in the container or passed explicitly."
                )

            db = active_pool.get_pool()
            async with db.acquire() as conn:
                row = await self._fetchval_scoped_unique(
                    conn,
                    col_expr,
                    val_param,
                    value,
                    scope_value,
                    use_savepoint=False,
                )
            return row is None
        except (asyncpg.DataError, ValueError, TypeError):
            return False


def _without_multipart_uploads(
    form: FormRequest, rules: dict[str, Any], *fields: str
) -> dict[str, Any]:
    # Multipart files are read separately with Request.file() by the controller.
    if form.request is not None:
        content_type = form.request.headers.get("content-type", "")
        if content_type.split(";", 1)[0].strip().lower() == "multipart/form-data":
            return {field: rule for field, rule in rules.items() if field not in fields}
    return rules


def _extract_update_id(form: FormRequest, resource: str) -> int | None:
    if form.request is None:
        return None
    match = re.search(
        rf"/docs/{re.escape(resource)}/(\d+)/update/?$", form.request.path
    )
    return int(match.group(1)) if match else None


def _unique_ci(table: str, column: str, ignore_id: int | None = None) -> UniqueRule:
    return UniqueRule(
        table=table,
        column=column,
        ignore_id=ignore_id,
        case_insensitive=True,
    )


def _scoped_unique_ci(
    table: str,
    column: str,
    scope_column: str,
    ignore_id: int | None = None,
) -> ScopedUniqueRule:
    return ScopedUniqueRule(
        table=table,
        column=column,
        scope_column=scope_column,
        ignore_id=ignore_id,
        case_insensitive=True,
    )


class DocVersionCreateRequest(FormRequest):
    """DocVersionCreateRequest validation request."""

    def rules(self) -> dict[str, str]:
        return {
            "version": "required|str|unique:doc_versions,version",
            "slug": "nullable|str|unique:doc_versions,slug",
            "sort_order": "nullable|int|min:0",
            "description": "nullable|str",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "version.unique": "A document version with this name already exists.",
            "slug.unique": "A document version with this slug already exists.",
        }


class DocVersionUpdateRequest(FormRequest):
    """DocVersionUpdateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        version_id = _extract_update_id(self, "versions")
        return {
            "version": [
                "required",
                "str",
                _unique_ci("doc_versions", "version", version_id),
            ],
            "slug": [
                "nullable",
                _unique_ci("doc_versions", "slug", version_id),
                "str",
            ],
            "sort_order": "nullable|int|min:0",
            "description": "nullable|str",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "version.unique": "A document version with this name already exists.",
            "slug.unique": "A document version with this slug already exists.",
        }


class DocGroupCreateRequest(FormRequest):
    """DocGroupCreateRequest validation request."""

    def rules(self) -> dict[str, str]:
        return _without_multipart_uploads(
            self,
            {
                "name": "required|str|unique:doc_groups,name",
                "doc_version_id": "required|int|exists:doc_versions,id",
                "parent_id": "nullable|int|exists:doc_groups,id",
                "description": "nullable|str",
                "slug": "nullable|str|unique:doc_groups,slug",
                "subtitle": "required|str|max:200",
                "sort_order": "nullable|int|min:0",
                "icon": "nullable|str|max:64",
                "image": "nullable|str|max:255",
                "example_link": "nullable|url",
                "is_active": "nullable|bool",
                **image_dimension_rules("image"),
            },
            "image",
        )

    def messages(self) -> dict[str, str]:
        return {
            "name.unique": "A document group with this name already exists.",
            "slug.unique": "A document group with this slug already exists.",
        }


class DocGroupUpdateRequest(FormRequest):
    """DocGroupUpdateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        group_id = _extract_update_id(self, "groups")
        return _without_multipart_uploads(
            self,
            {
                "name": [
                    "required",
                    "str",
                    _unique_ci("doc_groups", "name", group_id),
                ],
                "doc_version_id": "required|int|exists:doc_versions,id",
                "parent_id": "nullable|int|exists:doc_groups,id",
                "description": "nullable|str",
                "slug": [
                    "nullable",
                    _unique_ci("doc_groups", "slug", group_id),
                    "str",
                ],
                "subtitle": "required|str|max:200",
                "sort_order": "nullable|int|min:0",
                "icon": "nullable|str|max:64",
                "image": "nullable|str|max:255",
                "example_link": "nullable|url",
                "is_active": "nullable|bool",
                **image_dimension_rules("image"),
            },
            "image",
        )

    def messages(self) -> dict[str, str]:
        return {
            "name.unique": "A document group with this name already exists.",
            "slug.unique": "A document group with this slug already exists.",
        }


class DocCreateRequest(FormRequest):
    """DocCreateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        return {
            "title": [
                "required",
                "str",
                _scoped_unique_ci("docs", "title", "doc_group_id"),
            ],
            "doc_group_id": "required|int|exists:doc_groups,id",
            "content": "required|str",
            "slug": [
                "nullable",
                _scoped_unique_ci("docs", "slug", "doc_group_id"),
                "str",
            ],
            "sort_order": "nullable|int|min:0",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "title.unique": "A document with this title already exists in this group.",
            "slug.unique": "A document with this slug already exists in this group.",
        }


class DocUpdateRequest(FormRequest):
    """DocUpdateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        doc_id = _extract_update_id(self, "contents")
        return {
            "title": [
                "required",
                "str",
                _scoped_unique_ci("docs", "title", "doc_group_id", doc_id),
            ],
            "doc_group_id": "required|int|exists:doc_groups,id",
            "content": "required|str",
            "slug": [
                "nullable",
                _scoped_unique_ci("docs", "slug", "doc_group_id", doc_id),
                "str",
            ],
            "sort_order": "nullable|int|min:0",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "title.unique": "A documentation content with this title already exists in this group.",
            "slug.unique": "A documentation content with this slug already exists in this group.",
        }
