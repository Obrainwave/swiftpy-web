from __future__ import annotations

from swiftpy.helpers.helper import env
from swiftpy.mail import Mailable, MailMessage


class PostPublishedEmail(Mailable):
    """Subscriber notification email sent when an author publishes an article."""

    queue: str = "emails"
    tries: int = 3
    timeout: float | None = 60.0
    backoff: int | float = 5

    def __init__(
        self,
        *,
        recipient_email: str,
        recipient_name: str,
        author_name: str,
        post_title: str,
        post_subtitle: str | None,
        post_excerpt: str,
        post_url: str,
        visibility: str,
    ) -> None:
        super().__init__()
        self.recipient_email = recipient_email
        self.recipient_name = recipient_name
        self.author_name = author_name
        self.post_title = post_title
        self.post_subtitle = post_subtitle or ""
        self.post_excerpt = post_excerpt
        self.post_url = post_url
        self.visibility = visibility

    def build(self) -> MailMessage:
        app_name = env("APP_NAME", "SwiftPY")
        return MailMessage(
            subject=f"{self.author_name}: {self.post_title}",
            to=[self.recipient_email],
            template="mail/post_published",
            context={
                "app_name": app_name,
                "recipient_name": self.recipient_name,
                "author_name": self.author_name,
                "post_title": self.post_title,
                "post_subtitle": self.post_subtitle,
                "post_excerpt": self.post_excerpt,
                "post_url": self.post_url,
                "visibility": self.visibility,
            },
        )
