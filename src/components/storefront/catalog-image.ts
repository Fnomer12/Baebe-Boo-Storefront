/**
 * Supabase serves catalog photos full size with `Cache-Control: no-cache`, so
 * every phone downloads the original on every visit, and a Supabase outage
 * blanks every product photo at once. Routing them through the Next image
 * optimizer returns a resized WebP that Vercel caches at the edge.
 *
 * `width` must be one of the `deviceSizes`/`imageSizes` widths in
 * next.config.ts, or the optimizer rejects the request.
 */
export type CatalogImageWidth = 128 | 256 | 384 | 640 | 828 | 1080 | 1920;

export function catalogImageSrc(url: string, width: CatalogImageWidth): string {
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return url;
  }
  if (!host.endsWith(".supabase.co")) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}
