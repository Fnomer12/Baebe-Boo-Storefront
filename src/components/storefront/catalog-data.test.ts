import { describe, expect, it } from "vitest";
import { productAgeRanges } from "@/domain/catalog/product-taxonomy";
import { ageRanges, ageSlug } from "./catalog-data";

describe("ageSlug", () => {
  it("gives every stored age range the slug its shop-by-age link uses", () => {
    expect(productAgeRanges.map(ageSlug)).toEqual(ageRanges.map((range) => range.slug));
  });
});
