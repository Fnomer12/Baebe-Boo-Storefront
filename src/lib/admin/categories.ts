import "server-only";

import {
  CATEGORY_COLUMNS,
  DEFAULT_CATEGORY_EMOJI,
  categoriesFromRows,
  categoryFromRow,
  categorySlug,
  normalizeCategoryName,
  suggestSkuPrefix,
  type CatalogCategory,
  type CategoryRow,
} from "@/domain/catalog/categories";
import { supabaseAdmin } from "@/lib/supabase-admin";

export type AdminCategory = CatalogCategory & { productCount: number };

export class CategoryError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

async function readRows(): Promise<CatalogCategory[]> {
  const { data, error } = await supabaseAdmin.from("taxonomies").select(CATEGORY_COLUMNS).eq("kind", "category");
  if (error) throw new Error(error.message);
  return categoriesFromRows(data as CategoryRow[]);
}

async function readOne(id: string) {
  const { data, error } = await supabaseAdmin
    .from("taxonomies")
    .select(`${CATEGORY_COLUMNS}`)
    .eq("kind", "category")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new CategoryError("That category no longer exists. Reload the page.", 404);
  return data as CategoryRow;
}

async function productCounts(): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabaseAdmin
      .from("products")
      .select("category")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    for (const row of data ?? []) {
      const name = String(row.category ?? "");
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    if (!data || data.length < pageSize) break;
  }
  return counts;
}

export async function listAdminCategories(): Promise<AdminCategory[]> {
  const [categories, counts] = await Promise.all([readRows(), productCounts()]);
  return categories.map((category) => ({ ...category, productCount: counts.get(category.name) ?? 0 }));
}

function assertNameFree(categories: readonly CatalogCategory[], name: string, exceptId?: string) {
  const slug = categorySlug(name);
  if (!slug) throw new CategoryError("Use at least one letter or number in the name.");
  const clash = categories.find((category) => category.id !== exceptId && category.slug === slug);
  if (clash) throw new CategoryError(`There is already a category called “${clash.name}”.`, 409);
}

export async function createCategory(input: { name: string; emoji?: string }): Promise<CatalogCategory> {
  const name = normalizeCategoryName(input.name);
  const categories = await readRows();
  assertNameFree(categories, name);
  const sortOrder = Math.max(0, ...categories.map((category) => category.sortOrder)) + 10;
  const { data, error } = await supabaseAdmin
    .from("taxonomies")
    .insert({
      kind: "category",
      name,
      slug: categorySlug(name),
      sort_order: sortOrder,
      is_active: true,
      metadata: {
        sku_prefix: suggestSkuPrefix(name, categories.map((category) => category.skuPrefix)),
        emoji: input.emoji?.trim() || DEFAULT_CATEGORY_EMOJI,
      },
    })
    .select(CATEGORY_COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return categoryFromRow(data as CategoryRow)!;
}

export async function updateCategory(
  id: string,
  patch: { name?: string; emoji?: string; isActive?: boolean; move?: "up" | "down" },
): Promise<void> {
  const row = await readOne(id);

  if (patch.name !== undefined) {
    const name = normalizeCategoryName(patch.name);
    if (name !== row.name) {
      assertNameFree(await readRows(), name, id);
      const { error } = await supabaseAdmin.rpc("rename_product_category", {
        p_id: id,
        p_name: name,
        p_slug: categorySlug(name),
      });
      if (error) throw new Error(error.message);
    }
  }

  const fields: Record<string, unknown> = {};
  if (patch.emoji !== undefined) {
    const metadata = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
    fields.metadata = { ...metadata, emoji: patch.emoji.trim() || DEFAULT_CATEGORY_EMOJI };
  }
  if (patch.isActive !== undefined) fields.is_active = patch.isActive;
  if (Object.keys(fields).length) {
    const { error } = await supabaseAdmin
      .from("taxonomies")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw new Error(error.message);
  }

  if (patch.move) await move(id, patch.move);
}

/** Swaps places with the neighbour above or below, then renumbers 10, 20, 30... */
async function move(id: string, direction: "up" | "down") {
  const categories = await readRows();
  const index = categories.findIndex((category) => category.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= categories.length) return;
  const ordered = [...categories];
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  const changed = ordered
    .map((category, position) => ({ id: category.id, sortOrder: (position + 1) * 10, was: category.sortOrder }))
    .filter((entry) => entry.sortOrder !== entry.was);
  for (const entry of changed) {
    const { error } = await supabaseAdmin.from("taxonomies").update({ sort_order: entry.sortOrder }).eq("id", entry.id);
    if (error) throw new Error(error.message);
  }
}

/** Only an empty category can be deleted; anything with products gets hidden instead. */
export async function deleteCategory(id: string): Promise<void> {
  const row = await readOne(id);
  const { count, error: countError } = await supabaseAdmin
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("category", row.name ?? "");
  if (countError) throw new Error(countError.message);
  if (count) {
    throw new CategoryError(
      `${count} product${count === 1 ? " is" : "s are"} still in ${row.name}. Move them to another category first, or hide it instead.`,
      409,
    );
  }
  const { error } = await supabaseAdmin.from("taxonomies").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
