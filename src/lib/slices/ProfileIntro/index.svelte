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
  contentClass="grid max-w-7xl gap-8 px-5 pt-8 pb-12 md:grid-cols-2 md:gap-12 md:px-8 md:py-24 lg:gap-16"
>
  {#if isFilled.image(slice.primary.photo)}
    <!-- Full width at 390: on Squarespace this photo shrank to a 216px
         postage stamp in dark gutters (defect 1). -->
    <div class="md:sticky md:top-28 md:self-start">
      <PrismicImage
        field={slice.primary.photo}
        widths={[480, 800, 1200, 1600]}
        sizes="(min-width: 768px) 50vw, 100vw"
        class="h-auto w-full"
      />
    </div>
  {/if}

  <div class="@container flex flex-col gap-8 md:gap-12">
    {#if headlines.length}
      <!-- The brand sheet's display step: 64px, 44px under 560px. The step up
           also waits for a column of 30rem, where "Experiential Producer." fits
           on one line at 64px: in the two-column layout from 768px the column
           is 321px to 441px wide, and at 64px each title broke in two, so the
           three titles read as six equal lines. -->
      <div class="font-heading text-display-sm text-balance min-[35rem]:@min-[30rem]:text-display">
        {#each headlines as line, i (i)}
          <p>{line}</p>
        {/each}
      </div>
    {/if}

    {#if sections.length}
      <div class="border-b border-bone/30">
        {#each sections as section, i (i)}
          {@const isOpen = open.has(i)}
          {@const panelId = `${uid}-panel-${i}`}
          {@const triggerId = `${uid}-trigger-${i}`}
          <div class="border-t border-bone/30">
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
                  class="shrink-0 stroke-rust transition-transform duration-300 {isOpen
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
    line-height: 1.4;
    padding-block: 0.25rem;
    text-wrap: pretty;
  }
  /* A list under a paragraph is that paragraph's detail (Education: the
     school, then its two programmes), so it steps in under a hairline and
     drops to the muted ink. */
  .profile-panel :global(p + ul) {
    padding-left: 1rem;
    border-left: 1px solid color-mix(in srgb, var(--color-bone) 30%, transparent);
    color: var(--color-bone-muted);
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
