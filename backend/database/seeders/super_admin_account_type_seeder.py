from __future__ import annotations

from swiftpy.database import Query, Seeder

TARGET_ADMIN_EMAIL = "super@swiftpy.net"


class SuperAdminAccountTypeSeeder(Seeder):
    """Update the super@swiftpy.net admin user's account_type to super_admin."""

    async def run(self) -> None:
        await (
            Query.table("users")
            .where("email", TARGET_ADMIN_EMAIL)
            .update({"account_type": "super_admin"})
        )
