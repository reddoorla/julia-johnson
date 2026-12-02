<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import RichTextBody from "$lib/components/RichTextBody.svelte";

  let { slice }: SliceComponentProps<Content.TitleBlockSlice> = $props();

  // Each ground carries its own text colour, so every pairing is one the
  // theme-contrast test measures (white on black, white on surface, black on
  // white). The model's options keep their Squarespace-era names, because a
  // select value is content: "charcoal" is her black, "bone" her white, and
  // "forest" (green, retired by the brand sheet) renders as the surface band.
  const grounds = {
    charcoal: "bg-black text-white",
    forest: "bg-surface text-white",
    bone: "bg-white text-black",
  } as const;
  const ground = $derived(grounds[slice.primary.background ?? "charcoal"] ?? grounds.charcoal);
</script>

<ContentBand
  sliceType={slice.slice_type}
  variation={slice.variation}
  sectionClass={ground}
  contentClass="flex max-w-7xl flex-col items-center gap-4 px-5 py-12 text-center md:px-8 md:py-16"
>
  {#if isFilled.image(slice.primary.logo)}
    <PrismicImage field={slice.primary.logo} widths={[320, 640, 960]} class="h-auto w-56 md:w-80" />
  {/if}
  {#if slice.primary.heading}
    <h2 class="font-heading text-3xl leading-tight md:text-5xl">{slice.primary.heading}</h2>
  {/if}
  {#if isFilled.richText(slice.primary.text)}
    <div class="max-w-2xl text-base md:text-lg">
      <RichTextBody field={slice.primary.text} />
    </div>
  {/if}
</ContentBand>
