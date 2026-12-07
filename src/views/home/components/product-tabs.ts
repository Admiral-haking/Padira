import type { ProductTab } from './tabbed-product-section.client';

type CategoryLike = { _id: unknown; name?: string; parentId?: unknown };

/**
 * Builds one tab per root category, each carrying every id in its subtree.
 *
 * A product stores the specific categories it sits in, not its ancestors — the
 * store page resolves a root by expanding it to `subtreeIds` before querying. To
 * filter in the browser we need that same expansion up front, so it is computed
 * from the already-cached tree rather than with one query per root.
 *
 * Plain function in its own module (no data fetching, no JSX): the caller loads
 * the tree once at page level and shares the result across every tabbed section.
 * Fetching it inside the section instead put a second cached call inside a
 * streamed Suspense boundary, which blew up the boundary on the server and left
 * the whole section stranded in a hidden placeholder.
 */
export function buildProductTabs(categories: CategoryLike[]): ProductTab[] {
  const childrenByParent = new Map<string, string[]>();
  const roots: { id: string; name: string }[] = [];

  categories.forEach((category) => {
    const id = `${category._id}`;
    const parentId = category.parentId ? `${category.parentId}` : '';
    if (parentId) {
      const siblings = childrenByParent.get(parentId) ?? [];
      siblings.push(id);
      childrenByParent.set(parentId, siblings);
    } else {
      roots.push({ id, name: category.name ?? '' });
    }
  });

  const collect = (rootId: string): string[] => {
    const out: string[] = [];
    // Iterative walk with a seen-set: a malformed tree with a parent cycle would
    // otherwise recurse until the stack blows.
    const stack = [rootId];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const current = stack.pop() as string;
      if (seen.has(current)) continue;
      seen.add(current);
      out.push(current);
      (childrenByParent.get(current) ?? []).forEach((child) => stack.push(child));
    }
    return out;
  };

  return roots
    .filter((root) => root.name)
    .map((root) => ({ id: root.id, label: root.name, matchIds: collect(root.id) }));
}
