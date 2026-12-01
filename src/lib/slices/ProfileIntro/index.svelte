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
  contentClass="grid max-w-7xl gap-8 px-5 py-8 md:grid-cols-2 md:gap-12 md:px-8 md:py-16 lg:gap-16"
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

  <div class="flex flex-col gap-8">
    {#if headlines.length}
      <div class="font-heading text-[clamp(2.5rem,8vw,4rem)] leading-none">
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
            <h2>
              <button
                type="button"
                id={triggerId}
                class="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-4 text-left"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onclick={() => toggle(i)}
              >
                <span class="text-sm font-medium tracking-[0.2em] uppercase">{section.label}</span>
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
                class="profile-panel pb-6 text-base md:text-lg"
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
  .profile-panel :global(ul) {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .profile-panel :global(p + p),
  .profile-panel :global(p + ul),
  .profile-panel :global(ul + p) {
    margin-top: 0.5rem;
  }
</style>
