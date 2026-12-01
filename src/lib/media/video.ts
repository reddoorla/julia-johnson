// Where a video plays from. Native files sit in Prismic's media library for
// now and move to Cloudflare R2 later (decision 2026-12-01-1721), so a slice's
// video field is a plain link: a Media link today, a Web link to R2 tomorrow,
// with no change to the slice. YouTube arrives as a Prismic Embed field.
import { asLink, isFilled, type EmbedField, type LinkField } from "@prismicio/client";

/** The playable URL of a video link field, or null when there is none. Only
 *  http(s) URLs pass: a document link or a `javascript:` web link never
 *  becomes a <video src>. */
export function videoUrl(field: LinkField | null | undefined): string | null {
  if (!field || !isFilled.link(field)) return null;
  const href = asLink(field);
  if (typeof href !== "string") return null;
  try {
    const u = new URL(href);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character YouTube id in a watch, short, embed or shorts URL, or null
 *  for anything that is not YouTube. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/);
      id = m?.[1] ?? null;
    }
  }
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** The YouTube id behind a Prismic Embed field, or null. */
export function embedYoutubeId(field: EmbedField | null | undefined): string | null {
  if (!field || !isFilled.embed(field)) return null;
  return youtubeId(field.embed_url);
}
