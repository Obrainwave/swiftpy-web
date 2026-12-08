from __future__ import annotations

from swiftpy.schemas import BaseSchema


class DocVersionCreate(BaseSchema):
    version: str
    slug: str
    description: str | None
    sort_order: int
    is_active: bool

class DocVersionUpdate(BaseSchema):
    version: str | None
    slug: str | None
    description: str | None
    sort_order: int | None
    is_active: bool | None


class DocGroupCreate(BaseSchema):
    name: str
    subtitle: str
    slug: str | None
    doc_version_id: int
    parent_id: int | None
    description: str
    example_link: str | None
    icon: str
    sort_order: int
    is_active: bool
    

class DocGroupUpdate(BaseSchema):
    name: str | None
    subtitle: str | None
    slug: str | None
    doc_version_id: int | None
    parent_id: int | None
    description: str | None
    example_link: str | None
    icon: str | None
    sort_order: int | None
    is_active: bool | None

class DocCreate(BaseSchema):
    doc_version_id: int
    doc_group_id: int
    title: str
    slug: str
    content: str
    is_active: bool

class DocUpdate(BaseSchema):
    doc_version_id: int | None
    doc_group_id: int | None
    title: str | None
    slug: str | None
    content: str | None
    is_active: bool | None