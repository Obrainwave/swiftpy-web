from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import hashlib
import hmac
import json
import unittest
from typing import Any
from unittest.mock import AsyncMock, Mock, patch

from swiftpy import Application, NotFoundError, ValidationError
from swiftpy.testing.http_client import TestClient

from app.http.controllers.admin.monetization_controller import MonetizationController
from app.http.controllers.subscription_controller import SubscriptionController
from app.models.author import Author
from app.models.author_subscription import AuthorSubscription
from app.models.blog_category import BlogCategory
from app.models.blog_comment import BlogComment
from app.models.blog_post import BlogPost
from app.models.subscription_setting import SubscriptionSetting
from app.models.subscription_transaction import SubscriptionTransaction
from app.models.user import User
from app.services.admin.monetization_service import AdminMonetizationService
from app.services.author.author_monetization_service import AuthorMonetizationService
from app.services.author.author_post_service import AuthorPostService
from app.services.blog_service import BlogService
from app.services.payments.commission import calculate_commission_split
from app.services.payments.paystack_client import PaystackClient
from app.services.subscription_service import SubscriptionService


class SubscriptionsAndPublishingTests(unittest.IsolatedAsyncioTestCase):
    def test_commission_split_exact_conservation(self) -> None:
        split_20 = calculate_commission_split(500000, 20)
        self.assertEqual(split_20.platform_fee_minor, 100000)
        self.assertEqual(split_20.author_net_minor, 400000)
        self.assertEqual(split_20.author_commission_percent, Decimal("80.00"))

        # Odd cent rounding conservation: 999 * 15.55% = 155.3445 -> 155 fee + 844 net = 999
        split_odd = calculate_commission_split(999, Decimal("15.55"))
        self.assertEqual(split_odd.platform_fee_minor, 155)
        self.assertEqual(split_odd.author_net_minor, 844)
        self.assertEqual(
            split_odd.platform_fee_minor + split_odd.author_net_minor,
            split_odd.gross_amount_minor,
        )

        split_zero = calculate_commission_split(2500, 0)
        self.assertEqual(split_zero.platform_fee_minor, 0)
        self.assertEqual(split_zero.author_net_minor, 2500)

        split_full = calculate_commission_split(2500, 100)
        self.assertEqual(split_full.platform_fee_minor, 2500)
        self.assertEqual(split_full.author_net_minor, 0)

        with self.assertRaises(ValidationError):
            calculate_commission_split(5000, 105)
        with self.assertRaises(ValidationError):
            calculate_commission_split(-1, 20)

    def test_paystack_webhook_hmac_sha512_verification(self) -> None:
        client = PaystackClient(
            secret_key="sk_test_secret_123",
            webhook_secret="wh_secret_123",
        )
        raw = b'{"event":"charge.success","data":{"reference":"ref_123"}}'
        valid_sig = hmac.new(b"wh_secret_123", raw, hashlib.sha512).hexdigest()

        self.assertTrue(client.verify_webhook_signature(raw, valid_sig))
        self.assertTrue(client.verify_webhook_signature(raw, valid_sig.upper()))
        self.assertFalse(client.verify_webhook_signature(raw + b" ", valid_sig))
        self.assertFalse(client.verify_webhook_signature(raw, "bad_sig"))
        self.assertFalse(client.verify_webhook_signature(raw, None))

    async def test_minimal_draft_create_allows_missing_thumbnail_and_category(self) -> None:
        service = AuthorPostService()
        service.repo.slug_exists = AsyncMock(return_value=False)  # type: ignore[method-assign]
        created_post = BlogPost(
            title="My New Story",
            slug="my-new-story",
            status="draft",
            visibility="everyone",
            comment_policy="everyone",
            excerpt="",
            content="",
        )
        created_post.force_fill(id=51)
        with patch.object(
            service.repo,
            "create_author_post",
            new_callable=AsyncMock,
            return_value=created_post,
        ) as mock_create:
            result = await service.create_post(
                12,
                {"title": "My New Story"},
            )
            self.assertEqual(result.id, 51)
            assert mock_create.await_args is not None
            payload = mock_create.await_args.args[1]
        self.assertEqual(payload["status"], "draft")
        self.assertEqual(payload["slug"], "my-new-story")
        self.assertEqual(payload["visibility"], "everyone")
        self.assertEqual(payload["comment_policy"], "everyone")

    async def test_publish_post_requires_paid_toggle_for_paid_visibility(self) -> None:
        service = AuthorPostService()
        draft = BlogPost(
            title="Premium Guide",
            slug="premium-guide",
            blog_category_id=2,
            excerpt="",
            content="<p>Deep dive content here</p>",
            status="draft",
            visibility="everyone",
            comment_policy="everyone",
            email_sent_at=None,
        )
        draft.force_fill(id=77)

        author = Author(
            user_id=12,
            name="Ada",
            display_name="Ada",
            specialty="Python",
            bio="Bio",
            paid_subscriptions_enabled=False,
        )
        author.force_fill(id=4)
        settings = SubscriptionSetting(
            monthly_price_minor=500000,
            currency="NGN",
            platform_commission_percent=Decimal("20.00"),
            author_commission_percent=Decimal("80.00"),
            is_paid_subscriptions_active=True,
        )
        settings.force_fill(id=1)

        cat = BlogCategory(name="Python", slug="python", is_active=True)
        cat.force_fill(id=2)
        cat_query = Mock()
        cat_query.where.return_value = cat_query
        cat_query.first = AsyncMock(return_value=cat)

        with (
            patch.object(service.repo, "get_author_post", new_callable=AsyncMock, return_value=draft),
            patch("app.services.author.author_post_service.BlogCategory.where", return_value=cat_query),
            patch("app.services.author.author_post_service.Author.where", return_value=Mock(first=AsyncMock(return_value=author))),
            patch.object(service.monetization_repo, "get_or_create_settings", AsyncMock(return_value=settings)),
        ):
            with self.assertRaises(ValidationError):
                await service.publish_post(
                    12,
                    77,
                    {
                        "visibility": "paid_subscribers",
                        "comment_policy": "subscribers",
                        "send_email": False,
                    },
                )

            author.paid_subscriptions_enabled = True
            updated_post = BlogPost(
                title="Premium Guide",
                slug="premium-guide",
                blog_category_id=2,
                status="published",
                visibility="paid_subscribers",
                comment_policy="subscribers",
            )
            updated_post.force_fill(id=77)
            with patch.object(
                service.repo,
                "update_author_post",
                new_callable=AsyncMock,
                return_value=updated_post,
            ) as mock_update:
                published = await service.publish_post(
                    12,
                    77,
                    {
                        "visibility": "paid_subscribers",
                        "comment_policy": "subscribers",
                        "send_email": False,
                    },
                )
                self.assertEqual(published.status, "published")
                assert mock_update.await_args is not None
                saved_payload = mock_update.await_args.args[2]
                self.assertEqual(saved_payload["visibility"], "paid_subscribers")
                self.assertEqual(saved_payload["comment_policy"], "subscribers")
                self.assertEqual(saved_payload["excerpt"], "Deep dive content here")

    async def test_author_enable_paid_subscriptions_respects_global_flag(self) -> None:
        service = AuthorMonetizationService()
        author = Author(
            user_id=12,
            name="Ada",
            display_name="Ada",
            specialty="Python",
            bio="Bio",
            paid_subscriptions_enabled=False,
        )
        author.force_fill(id=4)
        settings = SubscriptionSetting(
            monthly_price_minor=500000,
            currency="NGN",
            platform_commission_percent=Decimal("20.00"),
            author_commission_percent=Decimal("80.00"),
            is_paid_subscriptions_active=False,
        )
        settings.force_fill(id=1)

        with (
            patch.object(author, "save", new_callable=AsyncMock) as mock_save,
            patch.object(service.repo, "get_author_by_user_id", AsyncMock(return_value=author)),
            patch.object(service.repo, "get_or_create_settings", AsyncMock(return_value=settings)),
        ):
            with self.assertRaises(ValidationError):
                await service.enable_paid_subscriptions(12)

            settings.is_paid_subscriptions_active = True
            res = await service.enable_paid_subscriptions(12)
            self.assertTrue(author.paid_subscriptions_enabled)
            self.assertIsNotNone(res["author"]["paid_enabled_at"])
            mock_save.assert_awaited_once()

    async def test_paywall_redacts_locked_content_and_enforces_comments(self) -> None:
        service = BlogService()
        post = BlogPost(
            title="Paid Only Dispatch",
            slug="paid-only-dispatch",
            author_id=20,
            excerpt="Teaser text",
            content="<p>Top secret architectural breakdown</p>",
            visibility="paid_subscribers",
            comment_policy="subscribers",
            status="published",
        )
        post.force_fill(id=90)

        author = Author(
            user_id=20,
            name="Ada",
            display_name="Ada",
            specialty="Core",
            bio="Bio",
            free_subscriptions_enabled=True,
            paid_subscriptions_enabled=True,
        )
        author.force_fill(id=4)
        settings = SubscriptionSetting(
            monthly_price_minor=500000,
            currency="NGN",
            platform_commission_percent=Decimal("20.00"),
            author_commission_percent=Decimal("80.00"),
            is_paid_subscriptions_active=True,
        )
        settings.force_fill(id=1)

        free_sub = AuthorSubscription(
            author_id=4,
            user_id=99,
            tier="free",
            status="active",
        )
        free_sub.force_fill(id=10)

        paid_sub = AuthorSubscription(
            author_id=4,
            user_id=100,
            tier="paid",
            status="active",
            current_period_end=datetime.now(timezone.utc) + timedelta(days=20),
        )
        paid_sub.force_fill(id=11)

        with (
            patch.object(service.repo, "get_post", AsyncMock(return_value=post)),
            patch.object(service.repo, "get_published_post_by_slug", AsyncMock(return_value=post)),
            patch.object(service.repo, "get_post_approved_comments", AsyncMock(return_value=[])),
            patch("app.services.blog_service.MonetizationRepository.get_or_create_settings", AsyncMock(return_value=settings)),
            patch("app.services.blog_service.MonetizationRepository.get_author_by_user_id", AsyncMock(return_value=author)),
            patch("app.services.blog_service.MonetizationRepository.get_subscription_by_author_and_user", AsyncMock(return_value=free_sub)),
        ):
            locked_view = await service.get_post("paid-only-dispatch", user_id=99)
            self.assertTrue(locked_view["is_locked"])
            self.assertEqual(locked_view["required_tier"], "paid")
            self.assertEqual(locked_view["content"], "")
            self.assertFalse(locked_view["can_comment"])
            with self.assertRaises(ValidationError):
                await service.add_comment(
                    "paid-only-dispatch",
                    user_id=99,
                    comment_text="Trying to bypass paywall",
                )

        with (
            patch.object(service.repo, "get_post", AsyncMock(return_value=post)),
            patch.object(service.repo, "get_published_post_by_slug", AsyncMock(return_value=post)),
            patch.object(service.repo, "get_post_approved_comments", AsyncMock(return_value=[])),
            patch("app.services.blog_service.MonetizationRepository.get_or_create_settings", AsyncMock(return_value=settings)),
            patch("app.services.blog_service.MonetizationRepository.get_author_by_user_id", AsyncMock(return_value=author)),
            patch("app.services.blog_service.MonetizationRepository.get_subscription_by_author_and_user", AsyncMock(return_value=paid_sub)),
        ):
            unlocked_view = await service.get_post("paid-only-dispatch", user_id=100)
            self.assertFalse(unlocked_view["is_locked"])
            self.assertEqual(
                unlocked_view["content"],
                "<p>Top secret architectural breakdown</p>",
            )
            self.assertTrue(unlocked_view["can_comment"])

    async def test_webhook_controller_rejects_bad_signature_and_processes_valid(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        sub_svc = AsyncMock(spec=SubscriptionService)
        sub_svc.process_webhook.side_effect = [
            (False, {"error": "Invalid Paystack webhook signature"}),
            (True, {"handled": True, "duplicate": False, "event": "charge.success"}),
        ]
        app.container.instance(SubscriptionService, sub_svc)
        app.post("/v1/api/webhooks/paystack", SubscriptionController.paystack_webhook)

        async with TestClient(app) as client:
            bad_res = await client.post(
                "/v1/api/webhooks/paystack",
                data=b'{"event":"charge.success"}',
                headers={"x-paystack-signature": "invalid"},
            )
            self.assertEqual(bad_res.status_code, 401)

            ok_res = await client.post(
                "/v1/api/webhooks/paystack",
                data=b'{"event":"charge.success"}',
                headers={"x-paystack-signature": "valid"},
            )
            self.assertEqual(ok_res.status_code, 200)
            self.assertTrue(ok_res.json()["data"]["handled"])

    async def test_admin_monetization_settings_computes_split_and_syncs_plan(self) -> None:
        service = AdminMonetizationService()
        service.paystack = PaystackClient(secret_key="sk_test_123")
        existing = SubscriptionSetting(
            monthly_price_minor=500000,
            currency="NGN",
            platform_commission_percent=Decimal("20.00"),
            author_commission_percent=Decimal("80.00"),
            paystack_plan_code=None,
            is_paid_subscriptions_active=True,
        )
        existing.force_fill(id=1)

        updated = SubscriptionSetting(
            monthly_price_minor=750000,
            currency="NGN",
            platform_commission_percent=Decimal("15.00"),
            author_commission_percent=Decimal("85.00"),
            paystack_plan_code="PLN_new_123",
            paystack_plan_amount_minor=750000,
            paystack_plan_currency="NGN",
            is_paid_subscriptions_active=True,
        )
        updated.force_fill(id=1)

        with (
            patch.object(service.repo, "get_or_create_settings", AsyncMock(return_value=existing)),
            patch.object(service.paystack, "create_plan", AsyncMock(return_value={"plan_code": "PLN_new_123"})) as mock_plan,
            patch.object(service.repo, "update_settings", AsyncMock(return_value=updated)),
        ):
            res = await service.update_settings(
                1,
                {
                    "monthly_price_minor": 750000,
                    "currency": "ngn",
                    "platform_commission_percent": 15,
                    "is_paid_subscriptions_active": True,
                },
            )
            mock_plan.assert_awaited_once()
            self.assertEqual(res["paystack_plan_code"], "PLN_new_123")
            self.assertEqual(res["platform_commission_percent"], 15.0)
            self.assertEqual(res["author_commission_percent"], 85.0)
            self.assertEqual(res["preview_platform_fee_minor"], 112500)
            self.assertEqual(res["preview_author_net_minor"], 637500)
