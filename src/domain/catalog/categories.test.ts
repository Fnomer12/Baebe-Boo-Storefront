import { describe, expect, it } from "vitest";
import {
  categoriesFromRows,
  categoryChoices,
  categoryFromRow,
  categorySlug,
  fallbackCategories,
  normalizeCategoryName,
  skuPrefixMap,
  suggestSkuPrefix,
} from "./categories";
import { generateSku } from "./product-taxonomy";
import { slugify } from "@/components/storefront/catalog-data";

describe("categorySlug", () => {
  it("matches the storefront's slugify, which builds category pages from products.category", () => {
    for (const name of ["Baby Clothing", "School Essentials", "Bath & Bedtime", "  Toys  ", "0–3 Months"]) {
      expect(categorySlug(name)).toBe(slugify(name));
    }
  });
});

describe("normalizeCategoryName", () => {
  it("collapses spaces so near-duplicates are one name", () => {
    expect(normalizeCategoryName("  Baby   Bath ")).toBe("Baby Bath");
  });
});

describe("categoryFromRow", () => {
  it("reads the prefix and emoji from metadata", () => {
    expect(
      categoryFromRow({ id: "1", name: "Baby Bath", slug: "baby-bath", sort_order: 5, is_active: true, metadata: { sku_prefix: "bb", emoji: "🛁" } }),
    ).toEqual({ id: "1", name: "Baby Bath", slug: "baby-bath", emoji: "🛁", skuPrefix: "BB", sortOrder: 5, isActive: true });
  });

  it("copes with missing metadata and drops nameless rows", () => {
    const row = categoryFromRow({ id: "2", name: "Toys", slug: null, sort_order: null, is_active: null, metadata: null });
    expect(row).toMatchObject({ slug: "toys", skuPrefix: "XX", emoji: "🛍️", isActive: true });
    expect(categoryFromRow({ id: "3", name: "  ", slug: "x", sort_order: 1, is_active: true, metadata: {} })).toBeNull();
  });
});

describe("categoriesFromRows", () => {
  it("sorts by sort order, then name", () => {
    const rows = [
      { id: "a", name: "Toys", slug: "toys", sort_order: 20, is_active: true, metadata: {} },
      { id: "b", name: "Feeding", slug: "feeding", sort_order: 10, is_active: true, metadata: {} },
      { id: "c", name: "Bath", slug: "bath", sort_order: 20, is_active: true, metadata: {} },
    ];
    expect(categoriesFromRows(rows).map((c) => c.name)).toEqual(["Feeding", "Bath", "Toys"]);
  });
});

describe("suggestSkuPrefix", () => {
  it("uses the initials of a two-word name", () => {
    expect(suggestSkuPrefix("Baby Bath", [])).toBe("BB");
  });

  it("skips prefixes already in use", () => {
    expect(suggestSkuPrefix("Baby Bath", ["BB"])).toBe("BA");
    expect(suggestSkuPrefix("Swim", ["SW", "SI"])).toBe("SM");
  });

  it("never clashes with the seeded categories", () => {
    const taken = fallbackCategories.map((c) => c.skuPrefix);
    const prefix = suggestSkuPrefix("Clothing Sets", taken);
    expect(taken).not.toContain(prefix);
  });

  it("falls back to a letter and digit when every pair is taken", () => {
    expect(suggestSkuPrefix("Ab", ["AB"])).toBe("A1");
  });
});

describe("categoryChoices", () => {
  const cats = [
    { ...fallbackCategories[0] },
    { ...fallbackCategories[1], isActive: false },
  ];

  it("offers live categories only", () => {
    expect(categoryChoices(cats)).toEqual(["Baby Clothing"]);
  });

  it("keeps a product's hidden category so editing it doesn't move the product", () => {
    expect(categoryChoices(cats, "Baby Shoes")).toEqual(["Baby Clothing", "Baby Shoes"]);
  });
});

describe("generateSku with managed prefixes", () => {
  it("uses the category's own prefix", () => {
    const sku = generateSku("Baby Bath", { prefixes: skuPrefixMap([{ ...fallbackCategories[0], name: "Baby Bath", skuPrefix: "BB" }]) });
    expect(sku.startsWith("BB-")).toBe(true);
  });

  it("still knows the original prefixes without a map", () => {
    expect(generateSku("Toys").startsWith("TY-")).toBe(true);
  });
});
