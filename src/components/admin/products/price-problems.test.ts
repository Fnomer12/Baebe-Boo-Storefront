import { describe, expect, it } from "vitest";
import { priceProblems, priceProblemSummary } from "./price-problems";
import type { VariantDraft } from "./wizard-state";

function row(overrides: Partial<VariantDraft>): VariantDraft {
  return {
    key: "a",
    title: "Pink / 3M",
    price: "45",
    compareAtPrice: "",
    removed: false,
    ...overrides,
  } as VariantDraft;
}

describe("priceProblems", () => {
  it("is empty for a clean grid", () => {
    expect(priceProblems([row({}), row({ key: "b", compareAtPrice: "60" })])).toEqual([]);
  });

  it("names the row and the was-price when the price passes it", () => {
    const [problem] = priceProblems([row({ price: "45", compareAtPrice: "40" })]);
    expect(problem.key).toBe("a");
    expect(problem.involvesWasPrice).toBe(true);
    expect(problem.message).toContain("Pink / 3M");
    expect(problem.message).toContain("was-price");
  });

  it("flags a blank price without blaming the was-price", () => {
    const [problem] = priceProblems([row({ price: " " })]);
    expect(problem.involvesWasPrice).toBe(false);
  });

  it("skips removed rows", () => {
    expect(priceProblems([row({ price: "", removed: true })])).toEqual([]);
  });

  it("summarises the first few and counts the rest", () => {
    const rows = ["1", "2", "3", "4", "5"].map((key) => row({ key, price: "" }));
    expect(priceProblemSummary(priceProblems(rows))).toMatch(/And 2 more in red\.$/);
  });
});
