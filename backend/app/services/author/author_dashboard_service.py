from __future__ import annotations

from collections import Counter
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from typing import Any

from swiftpy import NotFoundError

from app.repositories.author.author_dashboard_repository import AuthorDashboardRepository
from app.repositories.author.author_post_repository import AuthorPostRepository
from app.repositories.monetization_repository import MonetizationRepository


def _serialize_post_item(post: Any) -> dict[str, Any]:
    data = dict(post) if isinstance(post, Mapping) else post.to_dict()
    for count_key in ("comments_count", "likes_count", "bookmarks_count"):
        data[count_key] = int(data.get(count_key) or 0)
    data["views"] = int(data.get("views") or 0)
    return data


def _extract_day_key(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc).date().isoformat() if value.tzinfo else value.date().isoformat()
    if isinstance(value, str) and len(value) >= 10:
        return value[:10]
    return None


def _iso_timestamp(value: Any) -> str:
    if isinstance(value, datetime):
        dt = value.astimezone(timezone.utc) if value.tzinfo else value.replace(tzinfo=timezone.utc)
        return dt.isoformat()
    return str(value or "")


class AuthorDashboardService:
    """Service orchestrating the Author Studio dashboard overview, analytics, followers, and notifications."""

    def __init__(self) -> None:
        self.repo = AuthorDashboardRepository()
        self.post_repo = AuthorPostRepository()

    async def get_dashboard_overview(
        self,
        user_id: int,
        *,
        page: int = 1,
        per_page: int = 10,
        search: str | None = None,
        status: str | None = None,
        sort: str = "newest",
    ) -> dict[str, Any]:
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")

        overview = await self.repo.get_dashboard_overview_data(
            user_id, author_id=int(author.id)
        )
        paginator = await self.post_repo.paginate_author_posts(
            user_id,
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            sort=sort,
        )
        posts_payload = paginator.to_dict()
        raw_items = posts_payload.get("data")
        if isinstance(raw_items, list):
            posts_payload["data"] = [_serialize_post_item(item) for item in raw_items]

        stats = dict(overview["stats"])
        try:
            monetization_repo = MonetizationRepository()
            sub_summary = await monetization_repo.get_author_earnings_summary(int(author.id))
            settings = await monetization_repo.get_or_create_settings()
            stats["paid_subscribers_count"] = sub_summary["paid_subscribers_count"]
            stats["free_subscribers_count"] = sub_summary["free_subscribers_count"]
            stats["active_subscribers_count"] = sub_summary["active_subscribers_count"]
            stats["author_net_minor"] = sub_summary["author_net_minor"]
            stats["currency"] = str(getattr(settings, "currency", "NGN") or "NGN")
            stats["followers_count"] = max(
                int(stats.get("followers_count") or 0),
                int(sub_summary["active_subscribers_count"]),
            )
        except Exception:
            pass

        return {
            "author": author.to_dict(),
            "stats": stats,
            "counts": overview["counts"],
            "posts": posts_payload,
        }

    async def get_analytics(self, user_id: int, *, days: int = 30) -> dict[str, Any]:
        bounded_days = max(7, min(int(days), 90))
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")

        overview = await self.repo.get_dashboard_overview_data(
            user_id, author_id=int(author.id)
        )
        raw = await self.repo.get_analytics_data(user_id, days=bounded_days)

        today = datetime.now(timezone.utc).date()
        start_day = today - timedelta(days=bounded_days - 1)
        daily_counts: dict[str, int] = {
            (start_day + timedelta(days=offset)).isoformat(): 0
            for offset in range(bounded_days)
        }
        devices: Counter[str] = Counter()
        browsers: Counter[str] = Counter()
        referrers: Counter[str] = Counter()

        for view in raw["views"]:
            day_key = _extract_day_key(getattr(view, "created_at", None))
            if day_key and day_key in daily_counts:
                daily_counts[day_key] += 1
            device = (getattr(view, "device", None) or "Desktop").strip() or "Desktop"
            browser = (getattr(view, "browser", None) or "Other").strip() or "Other"
            referrer = (getattr(view, "referrer", None) or "Direct").strip() or "Direct"
            devices[device] += 1
            browsers[browser] += 1
            referrers[referrer] += 1

        top_posts = [_serialize_post_item(post) for post in raw["posts"][:10]]

        return {
            "days": bounded_days,
            "stats": overview["stats"],
            "daily_reads": [
                {"date": day, "views": count}
                for day, count in daily_counts.items()
            ],
            "top_posts": top_posts,
            "devices": [
                {"label": label, "count": count}
                for label, count in devices.most_common(6)
            ],
            "browsers": [
                {"label": label, "count": count}
                for label, count in browsers.most_common(6)
            ],
            "referrers": [
                {"label": label, "count": count}
                for label, count in referrers.most_common(6)
            ],
        }

    async def get_followers(
        self, user_id: int, *, page: int = 1, per_page: int = 20
    ) -> dict[str, Any]:
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")
        paginator = await self.repo.paginate_followers(
            int(author.id), page=page, per_page=per_page
        )
        return paginator.to_dict()

    async def get_notifications(self, user_id: int, *, limit: int = 10) -> list[dict[str, Any]]:
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")

        bounded = max(1, min(int(limit), 30))
        data = await self.repo.get_notifications_data(
            user_id, author_id=int(author.id), limit=bounded
        )
        items: list[dict[str, Any]] = []

        for comment in data["comments"]:
            cdict = comment.to_dict()
            user = cdict.get("user") if isinstance(cdict.get("user"), Mapping) else {}
            post = cdict.get("blog_post") if isinstance(cdict.get("blog_post"), Mapping) else {}
            actor_name = user.get("name") or "Reader"
            post_title = post.get("title") or "your post"
            items.append(
                {
                    "id": f"comment-{cdict.get('id')}",
                    "type": "comment",
                    "title": f"New comment from {actor_name}",
                    "message": f"Commented on \"{post_title}\"",
                    "created_at": _iso_timestamp(cdict.get("created_at")),
                    "href": f"/blog/{post.get('slug')}" if post.get("slug") else "/author",
                }
            )

        for follower in data["followers"]:
            fdict = follower.to_dict()
            fan = fdict.get("follower") if isinstance(fdict.get("follower"), Mapping) else {}
            fan_name = fan.get("name") or "A reader"
            items.append(
                {
                    "id": f"follower-{fdict.get('id')}",
                    "type": "follower",
                    "title": f"{fan_name} followed you",
                    "message": "Your audience continues to grow.",
                    "created_at": _iso_timestamp(fdict.get("created_at")),
                    "href": "/author/followers",
                }
            )

        items.sort(key=lambda item: str(item.get("created_at") or ""), reverse=True)
        return items[:bounded]
