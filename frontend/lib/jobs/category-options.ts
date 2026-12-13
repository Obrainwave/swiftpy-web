import {
  MAX_GROUPED_SELECT_LEVELS,
  buildGroupedSelectTree,
  type GroupedSelectLevel,
  type GroupedSelectOption,
} from "@/lib/form/grouped-select";
import type { JobCategory } from "@/app/admin/jobs/types/job.type";

export interface JobCategoryOptionItem {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  sort_order?: number;
  jobs_count?: number;
}

export function getJobCategoryDescendantIds(
  categories: readonly Pick<JobCategory, "id" | "parent_id">[],
  rootId: number,
): Set<number> {
  const childrenByParent = new Map<number, number[]>();
  for (const cat of categories) {
    if (cat.parent_id == null) continue;
    const list = childrenByParent.get(cat.parent_id) ?? [];
    list.push(cat.id);
    childrenByParent.set(cat.parent_id, list);
  }

  const descendants = new Set<number>();
  const stack = [...(childrenByParent.get(rootId) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined || descendants.has(current)) continue;
    descendants.add(current);
    stack.push(...(childrenByParent.get(current) ?? []));
  }
  return descendants;
}

export function buildJobCategorySelectOptions(
  categories: readonly JobCategoryOptionItem[],
  {
    valueBy = "id",
    maxLevels = MAX_GROUPED_SELECT_LEVELS,
    excludeIds,
  }: {
    valueBy?: "id" | "slug";
    maxLevels?: GroupedSelectLevel | number;
    excludeIds?: ReadonlySet<number>;
  } = {},
): GroupedSelectOption[] {
  const filtered = excludeIds
    ? categories.filter((category) => !excludeIds.has(category.id))
    : [...categories];

  return buildGroupedSelectTree(filtered, {
    getId: (category) => category.id,
    getParentId: (category) => category.parent_id ?? null,
    getValue: (category) =>
      valueBy === "slug" ? category.slug : String(category.id),
    getLabel: (category) => category.name,
    getKeywords: (category) => [category.slug],
    getBadge: (category) =>
      typeof category.jobs_count === "number"
        ? String(category.jobs_count)
        : undefined,
    getSortOrder: (category) => category.sort_order ?? 0,
    maxLevels,
  });
}
