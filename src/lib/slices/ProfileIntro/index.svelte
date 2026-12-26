<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import { SvelteSet } from "svelte/reactivity";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import RichTextBody from "$lib/components/RichTextBody.svelte";
  import { slide } from "$lib/transitions";
  import { PHOTO_PARAMS } from "$lib/utils/image";

  let { slice }: SliceComponentProps<Content.ProfileIntroSlice> = $props();

  // The accordion is $lib/components/Accordion.svelte's behaviour, lifted:
  // that component takes plain-text content, and these panels are rich text
  // (Julia's lists). Same contract: a real <button> with aria-expanded and
  // aria-controls, a labelled region, several open at once.
  const open = new SvelteSet<number>();
  const uid = $props.id();
  const toggle = (i: number) => (open.has(i) ? open.delete(i) : open.add(i));

  const headlines = $derived(
    (slice.primary.headline ?? [])
      .map((block) => ("text" in block ? block.text : ""))
      .filter((t) => t.trim() !== ""),
  );
  const sections = $derived((slice.primary.sections ?? []).filter((s) => s.label));
</script>

<ContentBand
  sliceType={slice.slice_type}
  variation={slice.variation}
  contentClass="grid max-w-7xl gap-8 px-5 pt-8 pb-12 md:gap-12 md:px-8 md:py-24 lg:grid-cols-2 lg:gap-16"
>
  {#if isFilled.image(slice.primary.photo)}
    <!-- Full width at 390: on Squarespace this photo shrank to a 216px
         postage stamp in dark gutters (defect 1). One column until lg (the UX
         pass): from 768 to 1023 a half-width column was 321 to 448px wide,
         which held her titles to 43 to 60px. The photo is landscape; capped at
         36rem (576 by 384px) there, so on a 1023×700 tablet the first line of
         her first title is on the first screen (its second ends 13px below;
         without the cap the first starts at about 870px). -->
    <div class="max-w-xl lg:sticky lg:top-28 lg:max-w-none lg:self-start">
      <PrismicImage
        field={slice.primary.photo}
        imgixParams={PHOTO_PARAMS}
        widths={[480, 800, 1200, 1600]}
        sizes="(min-width: 1024px) 50vw, min(36rem, calc(100vw - 2.5rem))"
        class="h-auto w-full"
      />
    </div>
  {/if}

  <div class="@container flex flex-col gap-8 md:gap-12">
    {#if headlines.length}
      <!-- Her hero headers, in the display face: 48px at 390, 64px at 1280,
           never so large that a word outgrows its column. See `.headlines`. -->
      <div class="headlines type-display text-balance">
        <!-- Staggered (Julia, 2026-12-10: "offsetting CREATIVE // PRODUCER,
             EXPERIENTIAL // PRODUCER, VISIONARY // & DOER. so its
             staggered"): each title breaks after its first word, where her
             "//" fell, and its second line steps in. The space stays in the
             text, so a title still reads as one phrase. -->
        {#each headlines as line, i (i)}
          {@const [first, ...rest] = line.trim().split(/\s+/)}
          <p>
            <span class="block">{first}</span>{#if rest.length}<span class="stagger block">
                {" " + rest.join(" ")}
              </span>{/if}
          </p>
        {/each}
      </div>
    {/if}

    {#if sections.length}
      <div class="border-b border-ink/30">
        {#each sections as section, i (i)}
          {@const isOpen = open.has(i)}
          {@const panelId = `${uid}-panel-${i}`}
          {@const triggerId = `${uid}-trigger-${i}`}
          <div class="border-t border-ink/30">
            <!-- Her kicker role, in the text family: the global h2 rule would
                 set these in Space Grotesk. -->
            <h2 class="font-body">
              <button
                type="button"
                id={triggerId}
                class="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onclick={() => toggle(i)}
              >
                <span class="type-kicker">{section.label}</span>
                <ChevronDown
                  class="shrink-0 stroke-ink-muted transition-transform duration-300 {isOpen
                    ? 'rotate-180'
                    : ''}"
                  size={20}
                  aria-hidden="true"
                />
              </button>
            </h2>
            {#if isOpen}
              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                class="profile-panel max-w-[34em] pb-6 text-body"
                transition:slide={{ duration: 300 }}
              >
                <RichTextBody field={section.body} />
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </div>
</ContentBand>

<style>
  /* Her three titles in the display face, at its fluid step (48px at 390,
     64px at 1280), wrapping between words. In capitals the longest word,
     "EXPERIENTIAL", is 6.91 times its font size wide in Inter Tight 900, so
     14.4% of the column (14.4cqi, under the 14.47 that would fill it) is the
     most a word can take: at 390 (a 350px column) that is 50px and the 48px
     step stands; on a 320px phone (280px) it holds the titles to 40px rather
     than break "EXPERIENTIAL" mid-word. */
  .headlines {
    font-size: min(var(--display-step), 14.4cqi);
  }
  /* A little air between titles, so a title that wraps (a large browser
     default on a narrow phone) does not sit at the same pitch as the break
     between two titles (reddoorla/julia-johnson#22). */
  .headlines p + p {
    margin-top: 0.15em;
  }
  /* The second line's step, 1em. "PRODUCER." measures 5.704em in capitals
     (Chromium, 2026-12-10), so with the step it is 6.704em, inside
     "EXPERIENTIAL"'s 6.909em, the width the column cap above is sized to:
     the step never makes a line the widest. A 1.25em step measured 6.954em:
     flush with the column's edge at 320, and within 1px of it at 390. */
  .stagger {
    padding-left: 1em;
  }

  /* Her lists are lines, not bullets: one rhythm for a panel's lines, whether
     she typed them as paragraphs (Experience) or list items (Things I love).
     A line that wraps sits on a 1.4 leading and the next line 8px further on,
     so a wrapped line never reads as a new item. Padding rather than margins,
     so the two columns of a long list start level. */
  .profile-panel :global(ul) {
    list-style: none;
    padding: 0;
  }
  .profile-panel :global(p),
  .profile-panel :global(li) {
    /* Her body leading, 1.6 (her type spec replaced the 1.4 this was):
       the 8px between items still sets one item off from the next. */
    line-height: var(--text-body--line-height);
    padding-block: 0.25rem;
    text-wrap: pretty;
  }
  /* A list under a paragraph is that paragraph's detail (Education: the
     school, then its two programmes), so it steps in under a hairline and
     drops to the muted ink. */
  .profile-panel :global(p + ul) {
    padding-left: 1rem;
    border-left: 1px solid color-mix(in srgb, var(--color-ink) 30%, transparent);
    color: var(--color-ink-muted);
  }
  .profile-panel :global(ul + p) {
    margin-top: 0.75rem;
  }
  /* A long list of short lines (Things I love: eleven) runs in two columns
     where the column is wide enough for both, so the panel is half as tall. */
  @media (min-width: 64rem) {
    .profile-panel :global(ul:has(> li:nth-child(7))) {
      columns: 2;
      column-gap: 2rem;
    }
    .profile-panel :global(li) {
      break-inside: avoid;
    }
  }
</style>
