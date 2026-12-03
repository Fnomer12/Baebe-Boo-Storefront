/**
 * Which photo the gallery swaps to when a shopper picks a version.
 *
 * Photos are tagged to one variant row (`product_media.variant_id`), but a
 * colour photo shows every size of that colour. Without sharing, a dress
 * photographed as "Pink / 2-3Y" only appears when the shopper also picks
 * 2-3Y; picking Pink / 4-5Y leaves the wrong colour on screen.
 */

import { optionKey, optionValueKey, type OptionSelection } from "./product-options";

const colourKeys = new Set(["colour", "color"]);

type VariantWithImage = { id: string; optionValues: OptionSelection; imageUrl?: string };

/**
 * Gives each variant without its own photo the photo of a variant in the same
 * colour. A variant's own photo always wins. Products with no colour option
 * are returned unchanged, since there is nothing safe to match on.
 */
export function shareColourPhotos<T extends VariantWithImage>(variants: readonly T[]): T[] {
  const colourOf = (variant: T) => {
    for (const [name, value] of Object.entries(variant.optionValues)) {
      if (colourKeys.has(optionKey(name)) && value) return optionValueKey(value);
    }
    return "";
  };
  const photoByColour = new Map<string, string>();
  for (const variant of variants) {
    const colour = colourOf(variant);
    if (colour && variant.imageUrl && !photoByColour.has(colour)) photoByColour.set(colour, variant.imageUrl);
  }
  return variants.map((variant) => {
    if (variant.imageUrl) return variant;
    const shared = photoByColour.get(colourOf(variant));
    return shared ? { ...variant, imageUrl: shared } : variant;
  });
}
