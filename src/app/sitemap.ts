import type { MetadataRoute } from "next";
import { ageRanges, categories, parentingArticles } from "@/components/storefront/catalog-data";
import { listStorefrontProducts } from "@/lib/storefront-product";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://baebeboo.com";
  const products = await listStorefrontProducts();
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "daily" | "weekly" = "weekly") => ({
    url: `${origin}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  // Collections with nothing in them are left out so search engines are not
  // sent to empty pages.
  const categorySlugs = new Set(products.map((product) => product.categorySlug));
  const ageSlugs = new Set(products.map((product) => product.ageSlug));
  return [
    page("", 1),
    page("/store", 0.8, "daily"),
    ...["/stores", "/parenting", "/about", "/trust", "/track-records"].map((path) => page(path, 0.8)),
    ...categories.filter((category) => categorySlugs.has(category.slug)).map((category) => page(`/category/${category.slug}`, 0.7)),
    ...ageRanges.filter((age) => ageSlugs.has(age.slug)).map((age) => page(`/age/${age.slug}`, 0.7)),
    ...parentingArticles.map((article) => page(`/parenting/${article.slug}`, 0.6)),
    ...products.map((product) => page(`/products/${product.slug}`, 0.6)),
  ];
}
