import { describe, expect, it } from "vitest";
import { shareColourPhotos } from "./variant-images";

const PINK = "https://cdn.example.com/dress-pink.jpg";
const BLUE = "https://cdn.example.com/dress-blue.jpg";

function variant(colour: string, size: string, imageUrl?: string) {
  return {
    id: `${colour}-${size}`.toLowerCase(),
    optionValues: { colour, size },
    ...(imageUrl ? { imageUrl } : {}),
  };
}

describe("shareColourPhotos", () => {
  it("shows the colour photo for every size of that colour", () => {
    const result = shareColourPhotos([
      variant("Pink", "2-3Y", PINK),
      variant("Pink", "4-5Y"),
      variant("Blue", "2-3Y"),
      variant("Blue", "4-5Y", BLUE),
    ]);
    expect(result.map((item) => item.imageUrl)).toEqual([PINK, PINK, BLUE, BLUE]);
  });

  it("keeps a variant's own photo over its colour's", () => {
    const own = "https://cdn.example.com/dress-pink-back.jpg";
    const result = shareColourPhotos([variant("Pink", "2-3Y", PINK), variant("Pink", "4-5Y", own)]);
    expect(result[1].imageUrl).toBe(own);
  });

  it("matches colours regardless of case and the option's spelling", () => {
    const result = shareColourPhotos([
      { id: "a", optionValues: { color: "Blue-Lilac", size: "3M" }, imageUrl: BLUE },
      { id: "b", optionValues: { color: "blue–lilac", size: "6M" } },
    ]);
    expect(result[1].imageUrl).toBe(BLUE);
  });

  it("leaves a colour with no photo without one", () => {
    const result = shareColourPhotos([variant("Pink", "3M", PINK), variant("Green", "3M")]);
    expect(result[1].imageUrl).toBeUndefined();
  });

  it("does not share photos when there is no colour option", () => {
    const result = shareColourPhotos([
      { id: "a", optionValues: { size: "3M" }, imageUrl: PINK },
      { id: "b", optionValues: { size: "6M" } },
    ]);
    expect(result[1].imageUrl).toBeUndefined();
  });
});
