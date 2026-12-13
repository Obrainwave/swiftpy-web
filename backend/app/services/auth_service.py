from __future__ import annotations

from typing import Any

from swiftpy import verify_password_async
from swiftpy.auth import (
    AuthenticationError,
    JWTError,
    JWTIssuer,
    current_user_model,
)

from app.repositories.user_repository import UserRepository


class AuthService:
    """Handles credential verification and JWT pair issuance."""

    def __init__(self, users: UserRepository, jwt: JWTIssuer) -> None:
        self.users = users
        self.jwt = jwt

    async def login(self, email: str, password: str) -> dict[str, Any]:
        normalized_email = email.strip().lower()
        user = await self.users.find_by_email(normalized_email)

        if not user:
            raise AuthenticationError("Incorrect email or password provided")

        stored_hash = user.password if user is not None else ""
        password_ok = await verify_password_async(password, stored_hash)

        if not password_ok:
            raise AuthenticationError("Invalid email or password.")

        from app.helpers.helpers import serialize_auth_user

        tokens = self.jwt.issue_token_pair(
            subject=user.id,
            user=user,
        )
        return {
            **tokens,
            "user": await serialize_auth_user(user),
        }

    async def refresh(self, refresh_token: str) -> dict[str, Any]:
        try:
            tokens = await self.jwt.refresh_token_pair(
                refresh_token=refresh_token,
                rotate=True,
            )
        except JWTError as exc:
            raise AuthenticationError("Invalid or expired refresh token.") from exc

        user = current_user_model()
        if user is None:
            raise AuthenticationError("Invalid or expired refresh token.")

        from app.helpers.helpers import serialize_auth_user

        return {
            **tokens,
            "user": await serialize_auth_user(user),
        }
        
