/**
 * Product categories as the owner manages them in the admin.
 *
 * They live in `taxonomies` (kind = 'category'). The storefront finds a
 * category's products by slugifying `products.category`, so a category's slug
 * is always `categorySlug(name)` and is never edited on its own.
 *
 * `fallbackCategories` mirrors the seed rows. It is what every screen shows if
 * the table cannot be read, so a database hiccup never empties the menus.
 */
import { categorySkuPrefixes, productCategories } from "./product-taxonomy";

export type CatalogCategory = {
  id: string;
  name: string;
  slug: string;
  emoji: string;
  skuPrefix: string;
  sortOrder: number;
  isActive: boolean;
};

export type CategoryRow = {
  id: string;
  name: string | null;
  slug: string | null;
  sort_order: number | null;
  is_active: boolean | null;
  metadata: unknown;
};

export const CATEGORY_COLUMNS = "id,name,slug,sort_order,is_active,metadata";

export const DEFAULT_CATEGORY_EMOJI = "🛍️";

const fallbackEmoji: Record<string, string> = {
  "Baby Clothing": "🧸",
  "Baby Shoes": "👟",
  Feeding: "🍼",
  Toys: "🪁",
  "School Essentials": "🎒",
  Nursery: "🌙",
  "Gift Sets": "🎁",
  Maternity: "🤍",
  Accessories: "🎀",
  Clearance: "✨",
};

export function categorySlug(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Spaces collapsed, ends trimmed: "  baby   bath " and "baby bath" are one name. */
export function normalizeCategoryName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

export const fallbackCategories: CatalogCategory[] = [...productCategories, "Clearance"].map((name, index) => ({
  id: `fallback-${categorySlug(name)}`,
  name,
  slug: categorySlug(name),
  emoji: fallbackEmoji[name] ?? DEFAULT_CATEGORY_EMOJI,
  skuPrefix: categorySkuPrefixes[name] ?? "CR",
  sortOrder: (index + 1) * 10,
  isActive: true,
}));

export function categoryFromRow(row: CategoryRow): CatalogCategory | null {
  const name = normalizeCategoryName(String(row.name ?? ""));
  if (!name) return null;
  const metadata = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
  const prefix = typeof metadata.sku_prefix === "string" ? metadata.sku_prefix.trim().toUpperCase() : "";
  const emoji = typeof metadata.emoji === "string" ? metadata.emoji.trim() : "";
  return {
    id: String(row.id),
    name,
    slug: row.slug || categorySlug(name),
    emoji: emoji || DEFAULT_CATEGORY_EMOJI,
    skuPrefix: /^[A-Z0-9]{2,4}$/.test(prefix) ? prefix : "XX",
    sortOrder: Number(row.sort_order ?? 0),
    isActive: row.is_active !== false,
  };
}

/** Rows in display order, unreadable rows dropped. */
export function categoriesFromRows(rows: readonly CategoryRow[] | null | undefined): CatalogCategory[] {
  return (rows ?? [])
    .map(categoryFromRow)
    .filter((category): category is CatalogCategory => Boolean(category))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

/**
 * Two letters for a new category's SKUs, picked so they don't clash with one
 * already in use. "Baby Bath" tries BB, then BA, BT, AB... before falling back
 * to a letter and a digit.
 */
export function suggestSkuPrefix(name: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((prefix) => prefix.toUpperCase()));
  const words = normalizeCategoryName(name).toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(" ").filter(Boolean);
  const letters = words.join("");
  const candidates: string[] = [];
  if (words.length >= 2) candidates.push(words[0][0] + words[1][0]);
  if (letters.length >= 2) {
    candidates.push(letters.slice(0, 2));
    for (let i = 1; i < letters.length; i++) {
      candidates.push(letters[0] + letters[i]);
    }
    for (let i = 1; i < letters.length; i++) {
      for (let j = i + 1; j < letters.length; j++) candidates.push(letters[i] + letters[j]);
    }
  }
  for (const candidate of candidates) {
    if (!used.has(candidate)) return candidate;
  }
  const first = letters[0] || "C";
  for (let digit = 1; digit <= 9; digit++) {
    if (!used.has(`${first}${digit}`)) return `${first}${digit}`;
  }
  return "XX";
}

/** Name → SKU prefix, for `generateSku`. */
export function skuPrefixMap(categories: readonly CatalogCategory[]): Record<string, string> {
  return Object.fromEntries(categories.map((category) => [category.name, category.skuPrefix]));
}

/**
 * Names to offer in a product's category picker: every live category, plus the
 * product's current one if it has since been hidden, so editing an old product
 * never silently moves it.
 */
export function categoryChoices(categories: readonly CatalogCategory[], current?: string | null): string[] {
  const names = categories.filter((category) => category.isActive).map((category) => category.name);
  if (current && !names.includes(current)) names.push(current);
  return names;
}
