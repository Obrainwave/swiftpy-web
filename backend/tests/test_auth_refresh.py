from __future__ import annotations

from typing import Any
from unittest.mock import patch

import pytest
from swiftpy.auth import AuthenticationError, TokenRevokedError

from app.services.auth_service import AuthService


class FakeUser:
    id = 7
    email = "admin@example.test"
    is_admin = True
    password = "hashed-password"

    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "email": self.email,
            "is_admin": self.is_admin,
        }


class FakeUserRepository:
    def __init__(self) -> None:
        self.find_by_id_calls = 0

    async def find_by_id(self, user_id: int) -> FakeUser | None:
        self.find_by_id_calls += 1
        return FakeUser() if user_id == 7 else None

    async def find_by_email(self, email: str) -> FakeUser | None:
        return FakeUser() if email == "admin@example.test" else None


class FakeJWTIssuer:
    def __init__(self, *, hydrated_user: FakeUser | None = FakeUser()) -> None:
        self.refresh_called = False
        self.decode_called = False
        self.issued_claims: dict[str, Any] | None = None
        self.hydrated_user = hydrated_user

    def decode_token(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        self.decode_called = True
        raise AssertionError("refresh() should not decode before blacklist rotation")

    def issue_token_pair(
        self,
        subject: Any,
        *,
        claims: dict[str, Any] | None = None,
        refresh_claims: dict[str, Any] | None = None,
        user: Any = None,
    ) -> dict[str, str]:
        assert subject == 7
        assert claims is None
        assert refresh_claims is None
        assert user is not None
        self.issued_claims = claims
        return {"access_token": "minimal-access", "refresh_token": "refresh-token"}

    async def refresh_token_pair(
        self,
        refresh_token: str,
        *,
        rotate: bool,
    ) -> dict[str, str]:
        self.refresh_called = True
        assert refresh_token == "refresh-token"
        assert rotate is True
        if refresh_token == "revoked":
            raise TokenRevokedError("Refresh token has been revoked")
        return {"access_token": "rotated-access", "refresh_token": "rotated"}


@pytest.mark.asyncio
async def test_refresh_rotates_atomically_before_hydrating_user() -> None:
    users = FakeUserRepository()
    jwt = FakeJWTIssuer(hydrated_user=FakeUser())
    service = AuthService(users, jwt)  # type: ignore[arg-type]

    with patch("app.services.auth_service.current_user_model", return_value=jwt.hydrated_user):
        result = await service.refresh("refresh-token")

    assert jwt.refresh_called is True
    assert jwt.decode_called is False
    assert users.find_by_id_calls == 0
    assert result["access_token"] == "rotated-access"
    assert result["refresh_token"] == "rotated"
    assert result["user"]["is_admin"] is True


@pytest.mark.asyncio
async def test_refresh_fails_closed_when_hydrated_user_missing() -> None:
    users = FakeUserRepository()
    jwt = FakeJWTIssuer(hydrated_user=None)
    service = AuthService(users, jwt)  # type: ignore[arg-type]

    with (
        patch("app.services.auth_service.current_user_model", return_value=None),
        pytest.raises(AuthenticationError, match="Invalid or expired refresh token."),
    ):
        await service.refresh("refresh-token")


@pytest.mark.asyncio
async def test_login_issues_minimal_tokens_without_embedding_role_claims() -> None:
    users = FakeUserRepository()
    jwt = FakeJWTIssuer()
    service = AuthService(users, jwt)  # type: ignore[arg-type]

    with patch("app.services.auth_service.verify_password_async", return_value=True):
        result = await service.login("admin@example.test", "secret")

    assert jwt.issued_claims is None
    assert result["access_token"] == "minimal-access"
    assert result["user"]["is_admin"] is True
