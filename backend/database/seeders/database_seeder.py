from __future__ import annotations

from swiftpy.database.seeder import Seeder

from database.seeders.admin_seeder import AdminSeeder
from database.seeders.blog_category_seeder import BlogCategorySeeder
from database.seeders.super_admin_account_type_seeder import SuperAdminAccountTypeSeeder


class DatabaseSeeder(Seeder):
    """
    Root database seeder.
    Run via `swiftpy db:seed`. Call additional seeders using `await self.call(...)`.
    """

    async def run(self) -> None:
        # Example:
        # await self.call(UserSeeder)
        await self.call(AdminSeeder)
        await self.call(SuperAdminAccountTypeSeeder)
        await self.call(BlogCategorySeeder)
        # pass
