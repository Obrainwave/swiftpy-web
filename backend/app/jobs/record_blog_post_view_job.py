from __future__ import annotations

from swiftpy.queue.job import Job

from app.models.blog_post import BlogPost
from app.models.blog_post_view import BlogPostView


def _clip(value: str | None, limit: int = 255) -> str | None:
    return value[:limit] if value else None


def parse_user_agent(user_agent: str | None) -> dict[str, str | None]:
    ua = (user_agent or "").lower()
    if not ua:
        return {"device": None, "browser": None, "os": None}

    if any(token in ua for token in ("bot", "crawler", "spider")):
        device = "bot"
    elif "ipad" in ua or "tablet" in ua:
        device = "tablet"
    elif "mobi" in ua or "iphone" in ua or "android" in ua:
        device = "mobile"
    else:
        device = "desktop"

    browser = next(
        (
            name
            for token, name in (
                ("edg/", "Edge"),
                ("opr/", "Opera"),
                ("firefox/", "Firefox"),
                ("chrome/", "Chrome"),
                ("safari/", "Safari"),
            )
            if token in ua
        ),
        None,
    )
    os_name = next(
        (
            name
            for token, name in (
                ("windows", "Windows"),
                ("android", "Android"),
                ("iphone", "iOS"),
                ("ipad", "iOS"),
                ("mac os", "macOS"),
                ("linux", "Linux"),
            )
            if token in ua
        ),
        None,
    )
    return {"device": device, "browser": browser, "os": os_name}


class RecordBlogPostViewJob(Job):
    """Persist a blog post view and bump its counter outside the request cycle."""

    tries: int = 3
    backoff: int = 5

    def __init__(
        self,
        blog_post_id: int,
        user_id: int | None = None,
        ip_address: str | None = None,
        user_agent: str | None = None,
        session_id: str | None = None,
        referrer: str | None = None,
        **kwargs: object,
    ) -> None:
        super().__init__(
            blog_post_id=blog_post_id,
            user_id=user_id,
            ip_address=ip_address,
            user_agent=user_agent,
            session_id=session_id,
            referrer=referrer,
            **kwargs,
        )
        self.blog_post_id = blog_post_id
        self.user_id = user_id
        self.ip_address = ip_address
        self.user_agent = user_agent
        self.session_id = session_id
        self.referrer = referrer

    async def handle(self) -> None:
        await BlogPostView.create(
            {
                "blog_post_id": self.blog_post_id,
                "user_id": self.user_id,
                "ip_address": _clip(self.ip_address),
                "user_agent": _clip(self.user_agent),
                "session_id": _clip(self.session_id),
                "referrer": _clip(self.referrer),
                **parse_user_agent(self.user_agent),
            }
        )
        await BlogPost.where("id", self.blog_post_id).where_null("views").update({"views": 0})
        await BlogPost.where("id", self.blog_post_id).increment("views")
