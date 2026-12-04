from __future__ import annotations

import asyncio
from types import SimpleNamespace

from typing import Any

import pytest

from swiftpy.mail import Mail

from app.mail.author_welcome_email import AuthorWelcomeEmail
from app.services.admin.author_service import AuthorService


class FakeRepo:
    def __init__(self, taken: set[str] | None = None, fail: bool = False) -> None:
        self.taken = taken or set()
        self.fail = fail
        self.users: list[dict[str, Any]] = []
        self.deleted: list[int] = []

    async def create_user(self, data: dict[str, Any]) -> SimpleNamespace:
        self.users.append(data)
        return SimpleNamespace(id=7)

    async def username_exists(self, username: str) -> bool:
        return username in self.taken

    async def delete_user(self, user_id: int) -> None:
        self.deleted.append(user_id)

    async def create_author(self, data: dict[str, Any]) -> SimpleNamespace:
        if self.fail:
            raise RuntimeError("boom")
        return SimpleNamespace(
            display_name="Jane D", name=data["name"], to_dict=lambda: {"id": 1, **data}
        )


def _service(repo: FakeRepo) -> AuthorService:
    service = AuthorService()
    service.repo = repo  # type: ignore[assignment]
    return service


def _payload(**extra: Any) -> dict[str, Any]:
    return {"email": "Jane.Doe@example.com", "name": "Jane", "bio": "b", **extra}


def test_create_author_creates_user_with_generated_password() -> None:
    repo = FakeRepo(taken={"jane.doe"})
    result = asyncio.run(_service(repo).create_author(_payload()))

    user = repo.users[0]
    assert result["user_id"] == 7
    assert result["temporary_password"] and user["password"] != result["temporary_password"]
    assert user["username"] != "jane.doe" and user["username"].startswith("jane.doe")
    assert user["is_admin"] is False


def test_create_author_uses_provided_password() -> None:
    repo = FakeRepo()
    result = asyncio.run(_service(repo).create_author(_payload(password="Chosen123!")))
    assert result["temporary_password"] == "Chosen123!"


def test_welcome_email_is_queued_with_credentials() -> None:
    repo = FakeRepo()
    with Mail.fake() as fake:
        result = asyncio.run(_service(repo).create_author(_payload()))
        fake.assert_queued(AuthorWelcomeEmail, count=1)

    assert result["email"] == "Jane.Doe@example.com"


def test_user_is_removed_when_author_creation_fails() -> None:
    repo = FakeRepo(fail=True)
    with pytest.raises(RuntimeError):
        asyncio.run(_service(repo).create_author(_payload()))
    assert repo.deleted == [7]
