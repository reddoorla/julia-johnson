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
  // A section that holds one line is one of her one-liners (Musings: "Life is
  // Schrödinger’s cat paradox"), set in the brand's italic quote style. A
  // second line turns it back into a list, so the rule follows her content.
  const isOneLiner = (body: Content.ProfileIntroSliceDefaultPrimarySectionsItem["body"]) =>
    (body ?? []).length === 1;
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

  <div class="flex flex-col gap-8 md:gap-12">
    {#if headlines.length}
      <!-- The brand sheet's display step: 64px, 44px under 560px. -->
      <div class="font-heading text-display-sm min-[35rem]:text-display">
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
                 would set these tracked capitals in the serif at 14px, under
                 the serif's 24px floor. -->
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
                class={[
                  "profile-panel pb-6",
                  isOneLiner(section.body)
                    ? "one-liner font-heading text-quote-sm italic min-[35rem]:text-quote"
                    : "max-w-[34em] text-body",
                ]}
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
     she typed them as paragraphs (Experience) or list items (Things I love). */
  .profile-panel :global(ul) {
    list-style: none;
    padding: 0;
  }
  /* A list under a paragraph is that paragraph's detail (Education: the
     school, then its two programmes), so it steps in under a hairline and
     drops to the muted ink. */
  .profile-panel :global(p + ul) {
    margin-top: 0.25rem;
    padding-left: 1rem;
    border-left: 1px solid color-mix(in srgb, var(--color-bone) 30%, transparent);
    color: var(--color-bone-muted);
  }
  /* Detail lines can wrap on a phone ("Film & TV Production, School of
     Cinematic Arts" at 390), so they sit tighter and apart: a wrapped line
     never reads as a new item. */
  .profile-panel :global(p + ul > li) {
    line-height: 1.4;
  }
  .profile-panel :global(p + ul > li + li) {
    margin-top: 0.5rem;
  }
  .profile-panel :global(ul + p) {
    margin-top: 1rem;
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
