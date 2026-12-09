from __future__ import annotations

import re
import unicodedata

from swiftpy.database import Seeder

from app.models.blog_category import BlogCategory

SubcategoryTree = tuple[str, tuple[str, ...]]
RootCategoryTree = tuple[str, tuple[SubcategoryTree, ...]]

BLOG_CATEGORY_TREE: tuple[RootCategoryTree, ...] = (
    (
        "Programming & Software Development",
        (
            (
                "Languages",
                (
                    "Python",
                    "JavaScript/TypeScript",
                    "Rust",
                    "Go",
                    "C#/C++",
                    "Java",
                    "SQL",
                ),
            ),
            (
                "Frontend & Web",
                (
                    "HTML/CSS",
                    "React/Vue/Svelte",
                    "UI/UX & Accessibility",
                    "Browser Performance",
                ),
            ),
            (
                "Backend & APIs",
                (
                    "REST & GraphQL",
                    "Microservices",
                    "Authentication & Caching",
                    "Databases",
                ),
            ),
            (
                "Mobile & Desktop",
                (
                    "iOS",
                    "Android",
                    "Cross-Platform (Flutter, React Native)",
                    "Desktop Apps",
                ),
            ),
            (
                "Game & Graphics Development",
                (
                    "Game Engines",
                    "Shaders & Rendering",
                    "Physics & Simulation",
                ),
            ),
        ),
    ),
    (
        "Architecture & System Design",
        (
            (
                "System Patterns",
                (
                    "Distributed Systems",
                    "Event-Driven Architecture",
                    "Domain-Driven Design (DDD)",
                    "Monoliths vs. Microservices",
                ),
            ),
            (
                "Scalability & Reliability",
                (
                    "High Availability",
                    "Load Balancing",
                    "Rate Limiting",
                    "Incident Postmortems",
                ),
            ),
            (
                "Code Quality",
                (
                    "Refactoring",
                    "Design Patterns",
                    "Testing & TDD",
                    "Legacy Code",
                ),
            ),
        ),
    ),
    (
        "Cloud, DevOps & Infrastructure",
        (
            (
                "Cloud Platforms",
                (
                    "AWS",
                    "Google Cloud",
                    "Azure",
                    "Serverless & Edge Computing",
                ),
            ),
            (
                "Containers & Orchestration",
                (
                    "Docker",
                    "Kubernetes",
                    "Service Mesh",
                ),
            ),
            (
                "CI/CD & Automation",
                (
                    "Git Workflows",
                    "Build Pipelines",
                    "Infrastructure as Code (Terraform, Ansible)",
                ),
            ),
            (
                "Observability & Networking",
                (
                    "Monitoring & Logging",
                    "DNS & CDNs",
                    "Linux & Shell Scripting",
                ),
            ),
        ),
    ),
    (
        "AI, Data & Emerging Tech",
        (
            (
                "Artificial Intelligence & ML",
                (
                    "LLMs & Prompt Engineering",
                    "Model Training & Fine-Tuning",
                    "AI Coding Workflows",
                ),
            ),
            (
                "Data Engineering",
                (
                    "Data Pipelines",
                    "Warehousing",
                    "Analytics & Visualization",
                ),
            ),
            (
                "Cybersecurity & Privacy",
                (
                    "Application Security",
                    "Zero Trust",
                    "Cryptography",
                    "Data Privacy",
                ),
            ),
            (
                "Web3 & Hardware",
                (
                    "Blockchain & Smart Contracts",
                    "IoT & Embedded Systems",
                    "Open Source",
                ),
            ),
        ),
    ),
    (
        "Tutorials, Tools & How-Tos",
        (
            (
                "Step-by-Step Guides",
                (
                    "Build-a-Project Tutorials",
                    "Setup & Configuration",
                    "Debugging Walkthroughs",
                ),
            ),
            (
                "Developer Tools",
                (
                    "IDEs & Extensions",
                    "CLI Utilities",
                    "Libraries & Frameworks",
                ),
            ),
            (
                "Comparisons & Lists",
                (
                    "Tool Comparisons",
                    '"Best X for Y" Roundups',
                    "Cheat Sheets",
                ),
            ),
        ),
    ),
    (
        "Career, Culture & Tech Industry",
        (
            (
                "Career Growth",
                (
                    "Coding Interviews",
                    "Junior-to-Senior Paths",
                    "Portfolios & Resumes",
                    "Freelancing",
                ),
            ),
            (
                "Engineering Management",
                (
                    "Team Culture",
                    "Code Reviews",
                    "Agile & Product Workflows",
                ),
            ),
            (
                "Industry News & Opinions",
                (
                    "Tech Trends",
                    "Startups & SaaS",
                    "Open Source Ecosystems",
                ),
            ),
        ),
    ),
)


def slugify_category(name: str) -> str:
    """Convert a blog category name into a URL-safe lowercase hyphenated slug."""
    normalized = (
        unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    )
    normalized = (
        normalized.lower().replace("c#", "c-sharp").replace("c++", "c-plus-plus")
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized).strip("-")
    if not slug:
        raise ValueError(f"Cannot generate valid slug for category name: {name!r}")
    return slug[:255]


class BlogCategorySeeder(Seeder):
    """Idempotent seeder for the 3-level hierarchical blog_categories taxonomy."""

    async def _get_or_create_category(
        self,
        *,
        name: str,
        parent_id: int | None,
        sort_order: int,
    ) -> int:
        slug = slugify_category(name)
        existing = (
            await BlogCategory.where("slug", slug)
            .or_where("name", name)
            .first()
        )
        if existing is not None:
            return existing.id

        created = await BlogCategory.create(
            {
                "name": name,
                "slug": slug,
                "description": None,
                "parent_id": parent_id,
                "sort_order": sort_order,
                "image": None,
                "is_active": True,
            }
        )
        return created.id

    async def run(self) -> None:
        for root_order, (root_name, subcategories) in enumerate(
            BLOG_CATEGORY_TREE, start=1
        ):
            root_id = await self._get_or_create_category(
                name=root_name,
                parent_id=None,
                sort_order=root_order,
            )
            for sub_order, (sub_name, leaves) in enumerate(subcategories, start=1):
                sub_id = await self._get_or_create_category(
                    name=sub_name,
                    parent_id=root_id,
                    sort_order=sub_order,
                )
                for leaf_order, leaf_name in enumerate(leaves, start=1):
                    await self._get_or_create_category(
                        name=leaf_name,
                        parent_id=sub_id,
                        sort_order=leaf_order,
                    )
