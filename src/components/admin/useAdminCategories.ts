"use client";

import { useEffect, useState } from "react";
import { fallbackCategories, type CatalogCategory } from "@/domain/catalog/categories";

/**
 * The categories managed on the Categories page, for pickers in other admin
 * screens. Starts with the built-in list so a picker is never empty, then
 * swaps in the live list once it loads.
 */
export function useAdminCategories(): CatalogCategory[] {
  const [categories, setCategories] = useState<CatalogCategory[]>(fallbackCategories);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/admin/categories")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        const list = payload?.categories as CatalogCategory[] | undefined;
        if (!cancelled && list?.length) setCategories(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return categories;
}
