from __future__ import annotations

from swiftpy.helpers.helper import env
from swiftpy.mail import Mailable, MailMessage


class AuthorWelcomeEmail(Mailable):
    """Credentials email sent when an admin creates an author account."""

    queue: str = "emails"
    tries: int = 3
    timeout: float | None = 60.0
    backoff: int | float = 5

    def __init__(
        self,
        name: str,
        email: str,
        username: str,
        password: str,
        login_url: str | None = None,
    ) -> None:
        super().__init__()
        self.name = name
        self.email = email
        self.username = username
        self.password = password
        self.login_url = login_url or f"{env('FRONTEND_URL', 'http://localhost:3333')}/login"

    def build(self) -> MailMessage:
        return MailMessage(
            subject="Your SwiftPY author account",
            to=[self.email],
            template="mail/author_welcome",
            context={
                "app_name": env("APP_NAME", "SwiftPY"),
                "name": self.name,
                "email": self.email,
                "username": self.username,
                "password": self.password,
                "login_url": self.login_url,
            },
        )
