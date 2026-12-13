from __future__ import annotations

from datetime import datetime, timezone

from swiftpy import Log
from swiftpy.helpers.helper import env
from swiftpy.mail import Mail
from swiftpy.queue.job import Job

from app.mail.post_published_email import PostPublishedEmail
from app.models.author import Author
from app.models.author_subscription import AuthorSubscription
from app.models.blog_post import BlogPost
from app.models.user import User


def is_subscription_currently_entitled(
    subscription: AuthorSubscription,
    *,
    required_tier: str = "free",
    now: datetime | None = None,
) -> bool:
    """Return True if a subscription row currently grants read/comment entitlement."""
    tier = str(getattr(subscription, "tier", "free") or "free")
    status = str(getattr(subscription, "status", "active") or "active")
    if required_tier == "paid" and tier != "paid":
        return False

    current_time = now or datetime.now(timezone.utc)
    if tier == "free":
        return status == "active"

    if status == "active":
        period_end = getattr(subscription, "current_period_end", None)
        if period_end is None:
            return True
        if isinstance(period_end, datetime):
            comparable = (
                period_end
                if period_end.tzinfo is not None
                else period_end.replace(tzinfo=timezone.utc)
            )
            return comparable >= current_time
        return True

    if status == "cancelled":
        period_end = getattr(subscription, "current_period_end", None)
        if isinstance(period_end, datetime):
            comparable = (
                period_end
                if period_end.tzinfo is not None
                else period_end.replace(tzinfo=timezone.utc)
            )
            return comparable > current_time

    return False


class DispatchPostNewsletterJob(Job):
    """Queue post notification emails to eligible author subscribers."""

    tries: int = 2
    backoff: int = 10

    def __init__(self, blog_post_id: int, **kwargs: object) -> None:
        super().__init__(blog_post_id=blog_post_id, **kwargs)
        self.blog_post_id = int(blog_post_id)

    async def handle(self) -> None:
        post = await BlogPost.where("id", self.blog_post_id).first()
        if post is None or str(getattr(post, "status", "")) != "published":
            return

        author = await Author.where("user_id", int(post.author_id)).first()
        if author is None:
            return

        visibility = str(getattr(post, "visibility", "everyone") or "everyone")
        required_tier = "paid" if visibility == "paid_subscribers" else "free"
        subs = await (
            AuthorSubscription.where("author_id", int(author.id))
            .where_in("status", ["active", "cancelled"])
            .get()
        )
        now = datetime.now(timezone.utc)
        eligible_user_ids = sorted(
            {
                int(sub.user_id)
                for sub in subs
                if is_subscription_currently_entitled(
                    sub, required_tier=required_tier, now=now
                )
            }
        )
        if not eligible_user_ids:
            return

        users = await User.where_in("id", eligible_user_ids).get()
        frontend_base = str(env("FRONTEND_URL", "http://localhost:3333")).rstrip("/")
        post_url = f"{frontend_base}/blog/{post.slug}"
        author_name = str(
            getattr(author, "display_name", None)
            or getattr(author, "name", None)
            or "SwiftPY Author"
        )

        for user in users:
            email = str(getattr(user, "email", "") or "").strip()
            if not email:
                continue
            try:
                await Mail.queue(
                    PostPublishedEmail(
                        recipient_email=email,
                        recipient_name=str(getattr(user, "name", "") or "Reader"),
                        author_name=author_name,
                        post_title=str(getattr(post, "title", "")),
                        post_subtitle=getattr(post, "subtitle", None),
                        post_excerpt=str(getattr(post, "excerpt", "") or ""),
                        post_url=post_url,
                        visibility=visibility,
                    )
                )
            except Exception:
                Log.exception(
                    "Failed to queue newsletter notification",
                    post_id=self.blog_post_id,
                    user_id=getattr(user, "id", None),
                )
