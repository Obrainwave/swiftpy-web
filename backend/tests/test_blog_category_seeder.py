from __future__ import annotations

import unittest
from typing import Any
from unittest.mock import patch

from app.models.blog_category import BlogCategory
from database.seeders.blog_category_seeder import (
    BLOG_CATEGORY_TREE,
    BlogCategorySeeder,
    slugify_category,
)


class _InMemoryCategoryStore:
    def __init__(self, initial_rows: list[dict[str, Any]] | None = None) -> None:
        self.rows: list[dict[str, Any]] = list(initial_rows or [])
        self.next_id = (
            max((int(row["id"]) for row in self.rows), default=0) + 1
        )
        self.checked_queries: list[tuple[str, str]] = []
        self.created_rows: list[dict[str, Any]] = []

    def find_existing(self, slug: str, name: str) -> BlogCategory | None:
        self.checked_queries.append((slug, name))
        for row in self.rows:
            if row["slug"] == slug or row["name"] == name:
                record = BlogCategory(
                    parent_id=row["parent_id"],
                    name=row["name"],
                    slug=row["slug"],
                    sort_order=row["sort_order"],
                    is_active=row["is_active"],
                )
                record.id = int(row["id"])
                return record
        return None

    async def create(self, payload: dict[str, Any]) -> BlogCategory:
        row = {"id": self.next_id, **payload}
        self.next_id += 1
        self.rows.append(row)
        self.created_rows.append(row)
        record = BlogCategory(
            parent_id=row["parent_id"],
            name=row["name"],
            slug=row["slug"],
            sort_order=row["sort_order"],
            is_active=row["is_active"],
        )
        record.id = int(row["id"])
        return record


class _FakeQuery:
    def __init__(self, store: _InMemoryCategoryStore, slug: str) -> None:
        self._store = store
        self._slug = slug
        self._name = ""

    def or_where(self, column: str, value: Any) -> _FakeQuery:
        assert column == "name"
        self._name = str(value)
        return self

    async def first(self) -> BlogCategory | None:
        return self._store.find_existing(self._slug, self._name)


class BlogCategorySeederTests(unittest.IsolatedAsyncioTestCase):
    def test_tree_structure_and_unique_slugs(self) -> None:
        roots = len(BLOG_CATEGORY_TREE)
        subs = sum(len(subcategories) for _, subcategories in BLOG_CATEGORY_TREE)
        leaves = sum(
            len(leaf_items)
            for _, subcategories in BLOG_CATEGORY_TREE
            for _, leaf_items in subcategories
        )
        self.assertEqual(roots, 6)
        self.assertEqual(subs, 22)
        self.assertEqual(leaves, 79)

        all_names = [
            name
            for root_name, subcategories in BLOG_CATEGORY_TREE
            for name in (
                root_name,
                *[sub_name for sub_name, _ in subcategories],
                *[leaf for _, leaf_items in subcategories for leaf in leaf_items],
            )
        ]
        all_slugs = [slugify_category(name) for name in all_names]
        self.assertEqual(len(all_names), 107)
        self.assertEqual(len(set(all_names)), 107)
        self.assertEqual(len(set(all_slugs)), 107)
        self.assertIn("Cross-Platform (Flutter, React Native)", all_names)
        self.assertIn("Infrastructure as Code (Terraform, Ansible)", all_names)
        self.assertIn('"Best X for Y" Roundups', all_names)
        self.assertEqual(slugify_category("C#/C++"), "c-sharp-c-plus-plus")

    async def test_seeder_inserts_three_level_tree_and_checks_existing_before_create(
        self,
    ) -> None:
        store = _InMemoryCategoryStore()

        def fake_where(column: str, value: Any) -> _FakeQuery:
            assert column == "slug"
            return _FakeQuery(store, str(value))

        seeder = BlogCategorySeeder()
        with (
            patch.object(BlogCategory, "where", side_effect=fake_where),
            patch.object(BlogCategory, "create", side_effect=store.create),
        ):
            await seeder.run()
            self.assertEqual(len(store.created_rows), 107)
            self.assertEqual(len(store.checked_queries), 107)

            # Re-running the seeder checks every row and creates zero duplicates.
            await seeder.run()
            self.assertEqual(len(store.created_rows), 107)
            self.assertEqual(len(store.checked_queries), 214)

        by_name = {row["name"]: row for row in store.rows}
        programming = by_name["Programming & Software Development"]
        languages = by_name["Languages"]
        rust = by_name["Rust"]
        self.assertIsNone(programming["parent_id"])
        self.assertEqual(languages["parent_id"], programming["id"])
        self.assertEqual(rust["parent_id"], languages["id"])
        self.assertEqual(programming["sort_order"], 1)
        self.assertEqual(languages["sort_order"], 1)
        self.assertEqual(rust["sort_order"], 3)

    async def test_seeder_reuses_preexisting_parent_by_slug_or_name(self) -> None:
        store = _InMemoryCategoryStore(
            initial_rows=[
                {
                    "id": 42,
                    "parent_id": None,
                    "name": "Programming & Software Development",
                    "slug": "programming-software-development",
                    "sort_order": 1,
                    "is_active": True,
                },
                {
                    "id": 99,
                    "parent_id": 42,
                    "name": "Languages",
                    "slug": "custom-languages-slug",
                    "sort_order": 1,
                    "is_active": True,
                },
            ]
        )

        def fake_where(column: str, value: Any) -> _FakeQuery:
            assert column == "slug"
            return _FakeQuery(store, str(value))

        seeder = BlogCategorySeeder()
        with (
            patch.object(BlogCategory, "where", side_effect=fake_where),
            patch.object(BlogCategory, "create", side_effect=store.create),
        ):
            await seeder.run()

        self.assertEqual(len(store.created_rows), 105)
        by_name = {row["name"]: row for row in store.rows}
        self.assertEqual(by_name["Languages"]["id"], 99)
        self.assertEqual(by_name["Frontend & Web"]["parent_id"], 42)
        self.assertEqual(by_name["Python"]["parent_id"], 99)
