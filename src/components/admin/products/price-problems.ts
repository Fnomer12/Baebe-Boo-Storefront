import type { VariantDraft } from "./wizard-state";

/**
 * Why a row's price will be refused, in words the seller can act on.
 *
 * `invalidPriceKeys` only says WHICH rows are wrong, which paints a cell red.
 * On a grid where the was-price column can be switched off, a red cell with a
 * generic banner under it does not tell anyone that the number in the way is a
 * was-price they set months ago.
 */
export type PriceProblem = {
  key: string;
  message: string;
  /** True when the was-price is what is wrong, so the column has to be on screen. */
  involvesWasPrice: boolean;
};

export function priceProblems(rows: readonly VariantDraft[]): PriceProblem[] {
  const problems: PriceProblem[] = [];
  for (const row of rows) {
    if (row.removed) continue;
    const label = row.title || "A version";
    const priceText = row.price.trim();
    const price = Number(priceText);

    if (priceText === "" || !Number.isFinite(price) || price < 0) {
      problems.push({
        key: row.key,
        message: `${label}: enter a price, like 45 or 45.50.`,
        involvesWasPrice: false,
      });
      continue;
    }

    const wasText = row.compareAtPrice.trim();
    if (!wasText) continue;
    const was = Number(wasText);
    if (!Number.isFinite(was) || was < 0) {
      problems.push({
        key: row.key,
        message: `${label}: the was-price is not a number. Fix it or clear it.`,
        involvesWasPrice: true,
      });
    } else if (was < price) {
      problems.push({
        key: row.key,
        message: `${label}: the was-price (GH₵${was}) is lower than the price (GH₵${price}). Raise the was-price, or clear it if the offer is over.`,
        involvesWasPrice: true,
      });
    }
  }
  return problems;
}

/** The first few problems as one sentence block, with a count for the rest. */
export function priceProblemSummary(problems: readonly PriceProblem[], shown = 3): string {
  if (problems.length === 0) return "";
  const lines = problems.slice(0, shown).map((problem) => problem.message);
  const rest = problems.length - lines.length;
  return rest > 0 ? `${lines.join(" ")} And ${rest} more in red.` : lines.join(" ");
}
