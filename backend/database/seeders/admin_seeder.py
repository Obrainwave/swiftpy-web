from __future__ import annotations

from swiftpy.database import Query, Seeder
from swiftpy import hash_password, env


class AdminSeeder(Seeder):
    """
    Database seeder for generating and seeding records.
    """

    async def run(self) -> None:
        await Query.table("users").upsert(
            [
                {
                    "name": env("ADMIN_NAME"),
                    "email": env("ADMIN_EMAIL"),
                    "password": hash_password(env("ADMIN_PASSWORD")),
                    "username": env("ADMIN_USERNAME"),
                    "phone": env("ADMIN_PHONE"),
                    "account_type": "super_admin",
                    "is_admin": True,
                }
            ],
            unique_by="email",
            update_columns=["name", "is_admin", "password", "username", "phone", "account_type"],
        )
