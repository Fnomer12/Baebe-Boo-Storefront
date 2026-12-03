import "server-only";

import {
  CATEGORY_COLUMNS,
  categoriesFromRows,
  fallbackCategories,
  type CatalogCategory,
} from "@/domain/catalog/categories";
import { isSupabaseAdminConfigured, supabaseAdmin } from "@/lib/supabase-admin";

/**
 * Categories for server-rendered pages. Falls back to the built-in list if the
 * table is empty or unreachable, so the shop's menus never go blank.
 */
export async function loadCatalogCategories({ includeHidden = false } = {}): Promise<CatalogCategory[]> {
  if (!isSupabaseAdminConfigured) return fallbackCategories;
  let query = supabaseAdmin.from("taxonomies").select(CATEGORY_COLUMNS).eq("kind", "category");
  if (!includeHidden) query = query.eq("is_active", true);
  const { data, error } = await query;
  if (error) return fallbackCategories;
  const categories = categoriesFromRows(data);
  return categories.length ? categories : fallbackCategories;
}
