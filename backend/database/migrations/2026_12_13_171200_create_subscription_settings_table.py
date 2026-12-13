from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateSubscriptionSettingsTable(Migration):
    """Create global admin subscription pricing, commission split, and Paystack plan config table."""

    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.big_integer("monthly_price_minor").unsigned().default(500000)
            table.string("currency", length=8).default("NGN")
            table.decimal("platform_commission_percent", precision=5, scale=2).default(20.00)
            table.decimal("author_commission_percent", precision=5, scale=2).default(80.00)
            table.string("paystack_plan_code", length=120).nullable()
            table.big_integer("paystack_plan_amount_minor").unsigned().nullable()
            table.string("paystack_plan_currency", length=8).nullable()
            table.boolean("is_paid_subscriptions_active").default(True)
            table.big_integer("updated_by").unsigned().nullable().index()
            table.timestamps(tz=True)

            table.foreign_key(
                column="updated_by",
                references="id",
                on="users",
                on_delete="SET NULL",
            )

        await Schema.create("subscription_settings", define)

        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'ALTER TABLE "subscription_settings" ADD CONSTRAINT "subscription_settings_price_check" '
                    'CHECK ("monthly_price_minor" >= 100);'
                )
                await conn.execute(
                    'ALTER TABLE "subscription_settings" ADD CONSTRAINT "subscription_settings_platform_pct_check" '
                    'CHECK ("platform_commission_percent" >= 0 AND "platform_commission_percent" <= 100);'
                )
                await conn.execute(
                    'ALTER TABLE "subscription_settings" ADD CONSTRAINT "subscription_settings_author_pct_check" '
                    'CHECK ("author_commission_percent" >= 0 AND "author_commission_percent" <= 100);'
                )
                await conn.execute(
                    'ALTER TABLE "subscription_settings" ADD CONSTRAINT "subscription_settings_pct_sum_check" '
                    'CHECK (("platform_commission_percent" + "author_commission_percent") = 100.00);'
                )
                await conn.execute(
                    'INSERT INTO "subscription_settings" '
                    '("monthly_price_minor", "currency", "platform_commission_percent", '
                    '"author_commission_percent", "is_paid_subscriptions_active", '
                    '"created_at", "updated_at") '
                    'SELECT 500000, \'NGN\', 20.00, 80.00, TRUE, NOW(), NOW() '
                    'WHERE NOT EXISTS (SELECT 1 FROM "subscription_settings");'
                )
        finally:
            await Schema._release_connection(conn, should_release)

    async def down(self) -> None:
        await Schema.drop_if_exists("subscription_settings")
