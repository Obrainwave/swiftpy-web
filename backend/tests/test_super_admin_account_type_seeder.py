from __future__ import annotations

import unittest
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, patch

from swiftpy.console.commands.seed import SeedCommand

from database.seeders.database_seeder import DatabaseSeeder
from database.seeders.super_admin_account_type_seeder import (
    SuperAdminAccountTypeSeeder,
    TARGET_ADMIN_EMAIL,
)


class _RecordingConn:
    def __init__(self) -> None:
        self.executed: list[tuple[str, tuple[Any, ...]]] = []

    async def execute(self, sql: str, *bindings: Any) -> str:
        self.executed.append((sql, bindings))
        return "UPDATE 1"


class SuperAdminAccountTypeSeederTests(unittest.IsolatedAsyncioTestCase):
    async def test_seeder_updates_super_admin_account_type(self) -> None:
        conn = _RecordingConn()
        seeder = SuperAdminAccountTypeSeeder()

        with patch(
            "swiftpy.database.query_builder.get_active_connection",
            return_value=conn,
        ):
            await seeder.run()

        self.assertEqual(len(conn.executed), 1)
        sql, bindings = conn.executed[0]
        self.assertEqual(
            sql,
            'UPDATE "users" SET "account_type" = $1 WHERE "email" = $2',
        )
        self.assertEqual(bindings, ("super_admin", TARGET_ADMIN_EMAIL))

    def test_seed_command_discovers_seeder_by_class_name(self) -> None:
        seeders_dir = Path(__file__).resolve().parents[1] / "database" / "seeders"
        resolved = SeedCommand._find_seeder_class(
            "SuperAdminAccountTypeSeeder",
            seeders_dir,
        )
        self.assertEqual(resolved.__name__, "SuperAdminAccountTypeSeeder")

    async def test_database_seeder_calls_super_admin_account_type_seeder(self) -> None:
        db_seeder = DatabaseSeeder()
        with patch.object(db_seeder, "call", new_callable=AsyncMock) as mock_call:
            await db_seeder.run()

        called_classes = [cls for args in mock_call.await_args_list for cls in args.args]
        self.assertIn(SuperAdminAccountTypeSeeder, called_classes)
