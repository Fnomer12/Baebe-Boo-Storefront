import { describe, expect, it } from "vitest";
import { catalogImageSrc } from "./catalog-image";

describe("catalogImageSrc", () => {
  it("sends Supabase photos through the image optimizer at the asked width", () => {
    const photo = "https://abc.supabase.co/storage/v1/object/public/product-images/a b.jpg";
    expect(catalogImageSrc(photo, 640)).toBe(`/_next/image?url=${encodeURIComponent(photo)}&w=640&q=75`);
  });

  it("leaves the site's own images and anything unparseable alone", () => {
    expect(catalogImageSrc("/products/carters/explore-more-selfie-phone.jpg", 640)).toBe("/products/carters/explore-more-selfie-phone.jpg");
    expect(catalogImageSrc("https://example.com/photo.jpg", 640)).toBe("https://example.com/photo.jpg");
    expect(catalogImageSrc("", 640)).toBe("");
  });
});
