export const MAX_GROUPED_SELECT_LEVELS = 3 as const;

export type GroupedSelectLevel = 1 | 2 | 3;
export type SelectOptionDepth = 0 | 1 | 2;

export interface SearchableSelectOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string[];
  disabled?: boolean;
}

export interface GroupedSelectOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string[];
  disabled?: boolean;
  selectable?: boolean;
  badge?: string;
  children?: GroupedSelectOption[];
}

export interface FlattenedGroupedOption {
  option: GroupedSelectOption;
  value: string;
  label: string;
  depth: SelectOptionDepth;
  level: GroupedSelectLevel;
  pathLabels: string[];
  parentPathLabel: string;
  hasChildren: boolean;
  selectable: boolean;
  disabled: boolean;
}

export interface BuildGroupedSelectTreeConfig<T> {
  getId: (item: T) => string | number;
  getParentId: (item: T) => string | number | null | undefined;
  getValue?: (item: T) => string;
  getLabel: (item: T) => string;
  getDescription?: (item: T) => string | undefined;
  getKeywords?: (item: T) => string[] | undefined;
  getDisabled?: (item: T) => boolean;
  getSelectable?: (item: T) => boolean;
  getSortOrder?: (item: T) => number;
  getBadge?: (item: T) => string | undefined;
  maxLevels?: number;
}

interface TreeEntry<T> {
  id: string;
  parentId: string | null;
  sortOrder: number;
  option: GroupedSelectOption;
  item: T;
}

/**
 * Clamp requested hierarchy depth to a valid select level between 1 and 3.
 */
export function clampGroupedSelectLevels(levels?: number): GroupedSelectLevel {
  if (levels === undefined || !Number.isFinite(levels)) {
    return MAX_GROUPED_SELECT_LEVELS;
  }
  const integer = Math.trunc(levels);
  if (integer <= 1) return 1;
  if (integer >= MAX_GROUPED_SELECT_LEVELS) return MAX_GROUPED_SELECT_LEVELS;
  return integer as GroupedSelectLevel;
}

function normalizeQueryTokens(query: string): string[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).filter(Boolean);
}

function matchesSearchTokens(haystackParts: Array<string | undefined>, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = haystackParts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Filter flat searchable select options by query tokens across label, description, and keywords.
 */
export function filterSearchableOptions(
  options: readonly SearchableSelectOption[],
  query: string
): SearchableSelectOption[] {
  const tokens = normalizeQueryTokens(query);
  if (tokens.length === 0) return [...options];
  return options.filter((option) =>
    matchesSearchTokens(
      [option.label, option.description, ...(option.keywords ?? [])],
      tokens
    )
  );
}

/**
 * Filter hierarchical grouped select options while keeping ancestor context for nested matches.
 */
export function filterGroupedSelectTree(
  options: readonly GroupedSelectOption[],
  query: string
): GroupedSelectOption[] {
  const tokens = normalizeQueryTokens(query);
  if (tokens.length === 0) return [...options];

  const visit = (
    nodes: readonly GroupedSelectOption[],
    ancestorParts: string[]
  ): GroupedSelectOption[] => {
    const result: GroupedSelectOption[] = [];

    for (const node of nodes) {
      const nodeParts = [
        ...ancestorParts,
        node.label,
        node.description ?? "",
        ...(node.keywords ?? []),
      ];
      const filteredChildren = node.children?.length
        ? visit(node.children, nodeParts)
        : undefined;
      const selfMatches = matchesSearchTokens(nodeParts, tokens);

      if (selfMatches || (filteredChildren && filteredChildren.length > 0)) {
        result.push({
          ...node,
          children: filteredChildren,
        });
      }
    }

    return result;
  };

  return visit(options, []);
}

/**
 * Flatten a nested GroupedSelectOption tree into renderable rows capped at up to 3 levels.
 */
export function flattenGroupedOptions(
  options: readonly GroupedSelectOption[],
  maxLevels: number = MAX_GROUPED_SELECT_LEVELS
): FlattenedGroupedOption[] {
  const clampedLevels = clampGroupedSelectLevels(maxLevels);
  const rows: FlattenedGroupedOption[] = [];

  const visit = (
    nodes: readonly GroupedSelectOption[],
    rawDepth: number,
    ancestorLabels: string[]
  ) => {
    const depth = Math.min(rawDepth, clampedLevels - 1) as SelectOptionDepth;
    const level = (depth + 1) as GroupedSelectLevel;

    for (const node of nodes) {
      const pathLabels = [...ancestorLabels, node.label];
      const children = node.children ?? [];
      rows.push({
        option: node,
        value: node.value,
        label: node.label,
        depth,
        level,
        pathLabels,
        parentPathLabel: ancestorLabels.join(" / "),
        hasChildren: children.length > 0 && rawDepth < clampedLevels - 1,
        selectable: node.selectable !== false,
        disabled: Boolean(node.disabled),
      });

      if (children.length > 0) {
        visit(children, rawDepth + 1, pathLabels);
      }
    }
  };

  visit(options, 0, []);
  return rows;
}

/**
 * Find the flattened option matching the given value anywhere in a grouped tree.
 */
export function findGroupedOptionByValue(
  options: readonly GroupedSelectOption[],
  value: string,
  maxLevels: number = MAX_GROUPED_SELECT_LEVELS
): FlattenedGroupedOption | undefined {
  if (!value && value !== "") return undefined;
  return flattenGroupedOptions(options, maxLevels).find((row) => row.value === value);
}

/**
 * Convert flat parent-linked records into a cycle-safe GroupedSelectOption tree capped at up to 3 levels.
 */
export function buildGroupedSelectTree<T>(
  items: readonly T[],
  config: BuildGroupedSelectTreeConfig<T>
): GroupedSelectOption[] {
  const clampedLevels = clampGroupedSelectLevels(config.maxLevels);
  const entryMap = new Map<string, TreeEntry<T>>();
  const entries: TreeEntry<T>[] = [];

  for (const item of items) {
    const id = String(config.getId(item));
    const rawParentId = config.getParentId(item);
    const parentId =
      rawParentId === null || rawParentId === undefined || rawParentId === ""
        ? null
        : String(rawParentId);

    const entry: TreeEntry<T> = {
      id,
      parentId: parentId === id ? null : parentId,
      sortOrder: config.getSortOrder ? config.getSortOrder(item) : 0,
      item,
      option: {
        value: config.getValue ? config.getValue(item) : id,
        label: config.getLabel(item),
        description: config.getDescription?.(item),
        keywords: config.getKeywords?.(item),
        disabled: config.getDisabled?.(item),
        selectable: config.getSelectable ? config.getSelectable(item) : true,
        badge: config.getBadge?.(item),
      },
    };
    entryMap.set(id, entry);
    entries.push(entry);
  }

  const childrenMap = new Map<string | null, TreeEntry<T>[]>();
  for (const entry of entries) {
    const validParentId =
      entry.parentId !== null && entryMap.has(entry.parentId) ? entry.parentId : null;
    const bucket = childrenMap.get(validParentId) ?? [];
    bucket.push(entry);
    childrenMap.set(validParentId, bucket);
  }

  const sortBucket = (bucket: TreeEntry<T>[]) =>
    [...bucket].sort(
      (left, right) =>
        left.sortOrder - right.sortOrder || left.option.label.localeCompare(right.option.label)
    );

  const visited = new Set<string>();

  const collectFlattenedDescendants = (
    parentId: string,
    visiting: Set<string>
  ): GroupedSelectOption[] => {
    const flattened: GroupedSelectOption[] = [];
    const bucket = sortBucket(childrenMap.get(parentId) ?? []);
    for (const child of bucket) {
      if (visited.has(child.id) || visiting.has(child.id)) continue;
      visited.add(child.id);
      flattened.push({ ...child.option });
      const nestedVisiting = new Set(visiting);
      nestedVisiting.add(child.id);
      flattened.push(...collectFlattenedDescendants(child.id, nestedVisiting));
    }
    return flattened;
  };

  const buildBranch = (
    parentId: string | null,
    depth: number,
    visiting: Set<string>
  ): GroupedSelectOption[] => {
    const bucket = sortBucket(childrenMap.get(parentId) ?? []);
    const nodes: GroupedSelectOption[] = [];

    for (const entry of bucket) {
      if (visited.has(entry.id) || visiting.has(entry.id)) continue;
      visited.add(entry.id);

      const nextVisiting = new Set(visiting);
      nextVisiting.add(entry.id);

      if (depth + 1 >= clampedLevels) {
        // Clamp deeper descendants onto the deepest allowed level so no options are dropped.
        nodes.push({ ...entry.option });
        nodes.push(...collectFlattenedDescendants(entry.id, nextVisiting));
        continue;
      }

      const childNodes = buildBranch(entry.id, depth + 1, nextVisiting);
      nodes.push({
        ...entry.option,
        children: childNodes.length > 0 ? childNodes : undefined,
      });
    }

    return nodes;
  };

  const roots = buildBranch(null, 0, new Set());

  // Promote any remaining disconnected cycle components cleanly to the root level.
  for (const entry of sortBucket(entries)) {
    if (visited.has(entry.id)) continue;
    visited.add(entry.id);
    const childNodes =
      clampedLevels > 1 ? buildBranch(entry.id, 1, new Set([entry.id])) : [];
    roots.push({
      ...entry.option,
      children: childNodes.length > 0 ? childNodes : undefined,
    });
  }

  return roots;
}
