<script lang="ts">
  import BrandIcon from "./BrandIcon.svelte";
  import { PRIVACY_PATH } from "$lib/privacy/policy";
  import type { FooterSocial, FooterItem, FooterImage, FooterColumn } from "$lib/site-config";

  interface Props {
    /** Optional per-route override of the `$lib/site-config.json` footer (no
     * route in the bare template supplies this). When present they take
     * precedence over the site-config socials/text chrome. */
    columns?: FooterColumn[];
    /** Social links from the site config (empty → none rendered). */
    socials?: FooterSocial[];
    /** The WHOLE rights line, verbatim. Use this only when the line is not of
     * the form "© <year> <owner>" — it freezes whatever year it contains, and
     * a copyright line that silently goes stale every January is worse than a
     * generic one. Prefer `owner`. */
    text?: string;
    /** Who holds the copyright, e.g. "Roalson Interests". The year is supplied
     * at render, so it cannot go stale. This is the prop a site should set. */
    owner?: string;
  }

  // Julia's footer: black ground, the JJ mark, socials, the rights line and
  // the Reddoor credit, in one compact row from md. `columns` (a per-route override) still wins when a
  // route supplies it.
  let { columns, socials = [], text, owner }: Props = $props();

  const isImage = (i: FooterItem): i is FooterImage => "image" in i;

  // Only http(s) links open in a new tab; tel:/mailto: stay same-tab.
  // Consistent shape — Svelte drops undefined attributes — so target/rel
  // can't drift between the text- and image-link branches.
  const isExternal = (href: string) => /^https?:\/\//i.test(href);
  const linkAttrs = (href: string) => ({
    href,
    target: isExternal(href) ? "_blank" : undefined,
    rel: isExternal(href) ? "noopener noreferrer" : undefined,
  });

  // Social network id (from site-config) → the BrandIcon glyph + an
  // accessible label. Networks BrandIcon can't draw are dropped rather than
  // rendered as an empty link.
  const NETWORK: Record<string, { platform: string; label: string }> = {
    facebook: { platform: "facebook", label: "Facebook" },
    twitter: { platform: "twitter", label: "Twitter" }, // BrandIcon aliases → X
    x: { platform: "x", label: "X" },
    instagram: { platform: "instagram", label: "Instagram" },
    linkedin: { platform: "linkedin", label: "LinkedIn" },
    "linkedin-company": { platform: "linkedin", label: "LinkedIn" },
    pinterest: { platform: "pinterest", label: "Pinterest" },
    youtube: { platform: "youtube", label: "YouTube" },
    reddit: { platform: "reddit", label: "Reddit" },
  };

  const known = $derived(
    socials
      // `Object.hasOwn` guard: a network literally named "toString" or
      // "constructor" would otherwise resolve to an inherited Object.prototype
      // member (truthy) and slip past the filter, then crash on `.platform`.
      .map((s) => ({
        ...s,
        meta: Object.hasOwn(NETWORK, s.network) ? NETWORK[s.network] : undefined,
      }))
      .filter((s): s is typeof s & { meta: { platform: string; label: string } } => !!s.meta),
  );
</script>

{#snippet logo(img: FooterImage["image"])}
  <img
    src={img.url}
    alt={img.alt ?? ""}
    style={img.maxWidth ? `max-width:${img.maxWidth}` : undefined}
  />
{/snippet}

{#snippet legal()}
  <!-- The rights line and the two links. One row with the mark and socials
       from md; below md it wraps under them. -->
  <p>{text ?? `© ${new Date().getFullYear()} ${owner ?? "Company Name"}`}</p>
  <p class="flex flex-wrap items-center gap-x-6 gap-y-2">
    <a href={PRIVACY_PATH} class="py-0.5 underline underline-offset-4 hover:text-ink-muted">
      Privacy Policy
    </a>
    <!-- Reddoor Personal sites are not white-labelled: the credit is part of
         the tier (decisions/2026-12-01-1640, workspace). tests/smoke
         asserts it. It is a credit, so it is in the muted grey, as the brand
         sheet sets credits (julia-johnson#28; the footer is Night in both
         themes, so 5.48:1 on its black), still underlined as every link is;
         a hover lifts it to ink, the way the other links drop to grey. -->
    <a
      href="https://reddoorla.com"
      target="_blank"
      rel="noopener"
      class="py-0.5 text-ink-muted underline underline-offset-4 hover:text-ink"
      data-testid="site-credit"
    >
      Site by Reddoor
    </a>
  </p>
{/snippet}

<!-- Her black, like the page: the green is retired (brand sheet). A hairline
     in the sheet's line colour, decoration only, marks where the page ends.
     Black in both themes: `data-theme="night"` keeps Night's line and muted
     ink inside it on a Day page (app.css), which its white mark needs. -->
<footer data-theme="night" class="mt-auto w-full border-t border-line bg-black text-white">
  <div class="mx-auto w-full max-w-7xl px-5 py-5 md:px-8">
    {#if columns?.length}
      <div class="flex flex-col sm:flex-row justify-between gap-8">
        {#each columns as col, colIndex (colIndex)}
          <div class="flex flex-col gap-2">
            {#each col.items as item, itemIndex (itemIndex)}
              {#if isImage(item)}
                {#if item.href}
                  <a {...linkAttrs(item.href)}>{@render logo(item.image)}</a>
                {:else}
                  {@render logo(item.image)}
                {/if}
              {:else if item.href}
                <a {...linkAttrs(item.href)}>{item.text}</a>
              {:else}
                <p>{item.text}</p>
              {/if}
            {/each}
          </div>
        {/each}
      </div>
      <div
        class="mt-6 flex flex-col gap-3 border-t border-line pt-5 text-sm sm:flex-row sm:items-center sm:justify-between"
      >
        {@render legal()}
      </div>
    {:else}
      <!-- Compact: one row from md (mark, rights and links, socials), so a
           short laptop gives the height back to the home reel. -->
      <div class="flex flex-wrap items-center gap-x-8 gap-y-3">
        <!-- The JJ mark signs the footer; her name stays in the nav. It is
             text in the display face (type-mark), so a contrast theme
             recolours it like any text. At 3.5rem its capitals are 41px tall,
             about the old monogram image's 40, and leading 0.73 makes its box
             the ink (static/fonts/README.md), so the footer's row keeps its
             height. The link is named
             by hidden text that starts with the visible "JJ", so a speech
             user who says "click JJ" reaches it (WCAG 2.5.3, label in name),
             and the rest says where it goes. -->
        <a href="/" class="inline-flex min-h-11 min-w-11 shrink-0 items-center">
          <span class="type-mark text-[3.5rem] leading-[0.73]" aria-hidden="true" data-jj-mark>
            JJ
          </span><span class="sr-only">JJ, Julia Johnson, home</span>
        </a>
        <div
          class="order-last flex basis-full flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between md:order-none md:flex-1 md:basis-auto md:justify-start md:gap-x-8"
        >
          {@render legal()}
        </div>
        {#if known.length > 0}
          <ul class="-mr-3 ml-auto flex items-center gap-1">
            <!-- Keyed by index: a network can repeat across footer blocks, and a
                 duplicate key throws each_key_duplicate at hydration. -->
            {#each known as social, i (i)}
              <li>
                {#if social.href}
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.meta.label}
                    class="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-ink-muted"
                  >
                    <BrandIcon platform={social.meta.platform} class="h-6 w-6" />
                  </a>
                {:else}
                  <!-- No recovered url — render the glyph, but not as a dead link. -->
                  <span
                    class="inline-flex min-h-11 min-w-11 items-center justify-center"
                    aria-label={social.meta.label}
                    role="img"
                  >
                    <BrandIcon platform={social.meta.platform} class="h-6 w-6" />
                  </span>
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    {/if}
  </div>
</footer>
