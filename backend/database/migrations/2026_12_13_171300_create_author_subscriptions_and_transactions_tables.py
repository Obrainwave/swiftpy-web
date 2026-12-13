from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateAuthorSubscriptionsAndTransactionsTables(Migration):
    """Create author_subscriptions, subscription_transactions, and paystack_webhook_events tables."""

    async def up(self) -> None:
        def define_subscriptions(table: Blueprint) -> None:
            table.id()
            table.big_integer("author_id").unsigned().index()
            table.big_integer("user_id").unsigned().index()
            table.string("tier", length=16).default("free")
            table.string("status", length=24).default("active")
            table.big_integer("price_minor").unsigned().default(0)
            table.string("currency", length=8).default("NGN")
            table.decimal("platform_commission_percent", precision=5, scale=2).default(0.00)
            table.decimal("author_commission_percent", precision=5, scale=2).default(100.00)
            table.string("paystack_customer_code", length=120).nullable()
            table.string("paystack_subscription_code", length=120).nullable()
            table.string("paystack_email_token", length=120).nullable()
            table.string("paystack_plan_code", length=120).nullable()
            table.string("paystack_authorization_code", length=120).nullable()
            table.timestamp("started_at", tz=True).nullable()
            table.timestamp("current_period_start", tz=True).nullable()
            table.timestamp("current_period_end", tz=True).nullable()
            table.timestamp("cancelled_at", tz=True).nullable()
            table.timestamps(tz=True)

            table.foreign_key(
                column="author_id",
                references="id",
                on="authors",
                on_delete="CASCADE",
                name="fk_author_subs_author_id",
            )
            table.foreign_key(
                column="user_id",
                references="id",
                on="users",
                on_delete="CASCADE",
                name="fk_author_subs_user_id",
            )
            table.unique(
                ["author_id", "user_id"],
                name="uq_author_subs_author_user",
            )
            table.index(
                ["author_id", "tier", "status"],
                name="idx_author_subs_author_tier_status",
            )

        await Schema.create("author_subscriptions", define_subscriptions)

        def define_transactions(table: Blueprint) -> None:
            table.id()
            table.big_integer("subscription_id").unsigned().index()
            table.big_integer("author_id").unsigned().index()
            table.big_integer("user_id").unsigned().index()
            table.string("paystack_reference", length=160).unique()
            table.string("paystack_transaction_id", length=120).nullable()
            table.string("paystack_plan_code", length=120).nullable()
            table.string("paystack_subscription_code", length=120).nullable()
            table.string("currency", length=8).default("NGN")
            table.big_integer("gross_amount_minor").unsigned()
            table.big_integer("platform_fee_minor").unsigned()
            table.big_integer("author_net_minor").unsigned()
            table.decimal("platform_commission_percent", precision=5, scale=2)
            table.decimal("author_commission_percent", precision=5, scale=2)
            table.string("status", length=24).default("pending")
            table.timestamp("billing_period_start", tz=True).nullable()
            table.timestamp("billing_period_end", tz=True).nullable()
            table.timestamp("paid_at", tz=True).nullable()
            table.text("metadata_json").nullable()
            table.timestamps(tz=True)

            table.foreign_key(
                column="subscription_id",
                references="id",
                on="author_subscriptions",
                on_delete="CASCADE",
                name="fk_sub_tx_sub_id",
            )
            table.foreign_key(
                column="author_id",
                references="id",
                on="authors",
                on_delete="CASCADE",
                name="fk_sub_tx_author_id",
            )
            table.foreign_key(
                column="user_id",
                references="id",
                on="users",
                on_delete="CASCADE",
                name="fk_sub_tx_user_id",
            )
            table.index(
                ["author_id", "status", "paid_at"],
                name="idx_sub_tx_author_status_paid",
            )
            table.index(
                ["user_id", "created_at"],
                name="idx_sub_tx_user_created",
            )

        await Schema.create("subscription_transactions", define_transactions)

        def define_webhook_events(table: Blueprint) -> None:
            table.id()
            table.string("event_key", length=180).unique()
            table.string("event_type", length=80)
            table.text("payload")
            table.timestamp("processed_at", tz=True)

        await Schema.create("paystack_webhook_events", define_webhook_events)

        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'ALTER TABLE "author_subscriptions" ADD CONSTRAINT "chk_author_subs_tier" '
                    "CHECK (\"tier\" IN ('free', 'paid'));"
                )
                await conn.execute(
                    'ALTER TABLE "author_subscriptions" ADD CONSTRAINT "chk_author_subs_status" '
                    "CHECK (\"status\" IN ('pending', 'active', 'past_due', 'cancelled', 'expired'));"
                )
                await conn.execute(
                    'CREATE UNIQUE INDEX IF NOT EXISTS "uq_author_subs_ps_code" '
                    'ON "author_subscriptions" ("paystack_subscription_code") '
                    'WHERE "paystack_subscription_code" IS NOT NULL;'
                )
                await conn.execute(
                    'ALTER TABLE "subscription_transactions" ADD CONSTRAINT "chk_sub_tx_status" '
                    "CHECK (\"status\" IN ('pending', 'success', 'failed'));"
                )
                await conn.execute(
                    'ALTER TABLE "subscription_transactions" ADD CONSTRAINT "chk_sub_tx_split" '
                    'CHECK ("gross_amount_minor" = ("platform_fee_minor" + "author_net_minor"));'
                )
                await conn.execute(
                    'INSERT INTO "author_subscriptions" '
                    '("author_id", "user_id", "tier", "status", "price_minor", "currency", '
                    '"platform_commission_percent", "author_commission_percent", "started_at", '
                    '"created_at", "updated_at") '
                    'SELECT af."author_id", af."user_id", \'free\', \'active\', 0, \'NGN\', '
                    '0.00, 100.00, COALESCE(af."created_at", NOW()), COALESCE(af."created_at", NOW()), '
                    'COALESCE(af."created_at", NOW()) '
                    'FROM "author_followers" af '
                    'ON CONFLICT ("author_id", "user_id") DO NOTHING;'
                )
        finally:
            await Schema._release_connection(conn, should_release)

    async def down(self) -> None:
        await Schema.drop_if_exists("paystack_webhook_events")
        await Schema.drop_if_exists("subscription_transactions")
        await Schema.drop_if_exists("author_subscriptions")
