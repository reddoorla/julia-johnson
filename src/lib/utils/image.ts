/**
 * Helpers for serving responsively-sized Prismic (imgix) images.
 *
 * Prismic image URLs are imgix URLs, so appending `w`/`auto`/`q` query params
 * makes the CDN return a correctly-sized, modern-format (WebP/AVIF) image.
 * Without a width param the full-resolution source is shipped — typically the
 * single largest Lighthouse performance cost (multi-MB heroes served into
 * ~800px boxes). See `srcset()` / `imgix()` below.
 */

import { KEEP_JPEG, photoId } from "../keep-jpeg.ts";

const PRISMIC_IMAGE_HOST = "images.prismic.io";

/**
 * `imgixParams` for a `PrismicImage`. Her Prismic URLs carry no query string,
 * so a call site that leaves this out gets the photo as JPEG. `format` picks
 * AVIF, WebP or the original from the browser's Accept header, and `q` is there
 * because `compress` alone picks a much lower quality.
 *
 * The case-study hero, CaseStudyGrid and PhotoGrid go through `photoParams`
 * instead: AVIF smooths the film grain off plain walls, and at 92 it still
 * shows in some of their photos (2026-12-24, #180).
 */
export const PHOTO_PARAMS = {
  auto: ["format", "compress"] as ("format" | "compress")[],
  q: 92,
};

/** `PHOTO_PARAMS`, or nothing (so JPEG) for a photo on the KEEP_JPEG list. */
export const photoParams = (url: string) => (KEEP_JPEG.has(photoId(url)) ? {} : PHOTO_PARAMS);

/** Width breakpoints used to build srcset candidates (device-pixel aware). */
export const DEFAULT_IMAGE_WIDTHS = [480, 768, 1024, 1440, 1920, 2560];

/**
 * True when `url` is a Prismic/imgix asset we can transform with query params.
 * Matches on the parsed hostname (not a substring) so a non-imgix URL that
 * merely mentions the host in its path can't be rewritten.
 */
export function isPrismicImageUrl(url: string | null | undefined): url is string {
  if (typeof url !== "string") return false;
  try {
    return new URL(url).hostname === PRISMIC_IMAGE_HOST;
  } catch {
    return false;
  }
}

/**
 * Return `url` with imgix params applied. Always sets `auto=format,compress`.
 * Non-Prismic or malformed URLs are returned unchanged.
 */
export function imgix(
  url: string | null | undefined,
  params: Record<string, string | number> = {},
): string {
  if (!url) return "";
  if (!isPrismicImageUrl(url)) return url;
  const u = new URL(url);
  u.searchParams.set("auto", "format,compress");
  // Prismic crop URLs ship `rect` + `w` + `h` together. Overriding only `w`
  // would leave the stale `h` behind, and imgix's default `fit=clip` then caps
  // the real output width to preserve that (now wrong) box — so the srcset
  // width descriptor would lie about the delivered pixels. Setting one
  // dimension drops the other unless the caller supplies both.
  if ("w" in params && !("h" in params)) u.searchParams.delete("h");
  if ("h" in params && !("w" in params)) u.searchParams.delete("w");
  for (const [key, value] of Object.entries(params)) {
    u.searchParams.set(key, String(value));
  }
  return u.toString();
}

/**
 * A photo's file at width `w`, with `photoParams`' settings, for the photo
 * viewer: with `imgix` alone, an enlarged photo was compressed harder than the
 * tile it opened from (#182).
 */
export function photoUrl(url: string, w: number): string {
  if (!isPrismicImageUrl(url)) return url;
  const { q } = PHOTO_PARAMS;
  if (!KEEP_JPEG.has(photoId(url))) return imgix(url, { w, q });
  const u = new URL(imgix(url, { w }));
  u.searchParams.delete("auto");
  return u.toString();
}

/**
 * Build a width-descriptor srcset for a Prismic image URL.
 * Returns `undefined` for non-Prismic URLs so the attribute can be omitted.
 * `at` gives the file at each width: `imgix`'s, or `photoUrl`'s.
 */
export function srcset(
  url: string | null | undefined,
  widths: number[] = DEFAULT_IMAGE_WIDTHS,
  at: (w: number) => string = (w) => imgix(url, { w }),
): string | undefined {
  if (!isPrismicImageUrl(url)) return undefined;
  return widths.map((w) => `${at(w)} ${w}w`).join(", ");
}
