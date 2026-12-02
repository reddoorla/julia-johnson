<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import { SvelteSet } from "svelte/reactivity";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import RichTextBody from "$lib/components/RichTextBody.svelte";
  import { slide } from "$lib/transitions";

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
         36rem (576 by 384px) there, so on a 1023×700 tablet her first title
         still ends on the first screen. -->
    <div class="max-w-xl lg:sticky lg:top-28 lg:max-w-none lg:self-start">
      <PrismicImage
        field={slice.primary.photo}
        widths={[480, 800, 1200, 1600]}
        sizes="(min-width: 1024px) 50vw, min(36rem, calc(100vw - 2.5rem))"
        class="h-auto w-full"
      />
    </div>
  {/if}

  <div class="@container flex flex-col gap-8 md:gap-12">
    {#if headlines.length}
      <!-- The brand sheet's display step (64px, 44px under 560px), sized to
           the column it sits in so each title holds one line: see
           `.headlines` below. -->
      <div class="headlines font-heading text-balance">
        {#each headlines as line, i (i)}
          <p>{line}</p>
        {/each}
      </div>
    {/if}

    {#if sections.length}
      <div class="border-b border-white/30">
        {#each sections as section, i (i)}
          {@const isOpen = open.has(i)}
          {@const panelId = `${uid}-panel-${i}`}
          {@const triggerId = `${uid}-trigger-${i}`}
          <div class="border-t border-white/30">
            <!-- The sheet's label step, in the text family: the global h2 rule
                 would set these tracked capitals in the serif, far under the
                 serif's 24px floor. -->
            <h2 class="font-body">
              <button
                type="button"
                id={triggerId}
                class="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onclick={() => toggle(i)}
              >
                <span class="text-label uppercase">{section.label}</span>
                <ChevronDown
                  class="shrink-0 stroke-coat transition-transform duration-300 {isOpen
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
  /* Her three titles on the display step, never wider than their column.
     "Experiential Producer.", the longest, is 7.2 to 7.3 times its font
     size wide in Instrument Serif, so 13.4% of the column (13.4cqi) leaves
     1 to 2% to spare (3.4px of 303 at 358, the tightest measured). Fixed
     steps broke a title in two twice in review: 64px in the 321px to 441px
     column of the two-column layout (768 to 1100, before the UX pass
     moved the two columns to lg), and 44px in the 305px
     column of a 360px phone. The sheet's steps stay the caps, 44px under
     560px and 64px above at the 16px default; they are in rem, so they
     grow with a reader's default like the rest of the type. The floor,
     1.75rem, stays over the serif's 24px. At the 16px default it is 28px
     and binds only under a 210px column, so each title is one line. At a
     larger default it binds sooner (42px at Chrome's 24px "Very large",
     under a 313px column), and under about a 302px column, 320 to about
     377 wide, a title wraps onto two lines that each fit: the reader's
     size wins over the one-line design, on purpose. Dropping the floor
     would set the titles smaller for that reader than at 16px. */
  .headlines {
    font-size: clamp(1.75rem, 13.4cqi, var(--text-display-sm));
    line-height: var(--text-display--line-height);
    letter-spacing: var(--text-display--letter-spacing);
  }
  /* A little air between titles, so a title that wraps (a large browser
     default on a narrow phone) does not sit at the same pitch as the break
     between two titles (reddoorla/julia-johnson#22). */
  .headlines p + p {
    margin-top: 0.15em;
  }
  /* `sm:`, 35rem: the sheet's step from 44 to 64px. */
  @media (min-width: 35rem) {
    .headlines {
      font-size: clamp(1.75rem, 13.4cqi, var(--text-display));
    }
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
    /* Tighter than --text-body's 1.6 on purpose: the 8px between items is
       what separates them, so the leading inside one stays close. */
    line-height: 1.4;
    padding-block: 0.25rem;
    text-wrap: pretty;
  }
  /* A list under a paragraph is that paragraph's detail (Education: the
     school, then its two programmes), so it steps in under a hairline and
     drops to the muted ink. */
  .profile-panel :global(p + ul) {
    padding-left: 1rem;
    border-left: 1px solid color-mix(in srgb, var(--color-white) 30%, transparent);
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
