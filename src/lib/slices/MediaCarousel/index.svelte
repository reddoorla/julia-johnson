<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, PrismicLink, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import Slider from "$lib/components/Slider.svelte";
  import { PHOTO_PARAMS } from "$lib/utils/image";

  let { slice }: SliceComponentProps<Content.MediaCarouselSlice> = $props();
  // The width a slide is drawn at: two share the row from 768px (Slider), less
  // the 14px between them and the band's gutters. Without it the browser took
  // the screen's width, and a 1x desktop fetched twice the pixels (#181).
  const SIZES =
    "(min-width: 1280px) 601px, (min-width: 768px) calc(50vw - 2rem - 7px), calc(100vw - 2.5rem)";
  const slides = $derived((slice.primary.slides ?? []).filter((s) => isFilled.image(s.image)));
</script>

{#if slides.length}
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    <Slider
      itemCount={slides.length}
      label={slice.primary.label || "Gallery"}
      cardsPerView={2}
      arrowClass="min-h-[44px] min-w-[44px] text-ink! hover:bg-ink/10 [&_svg]:stroke-ink-muted"
      pauseClass="min-h-11 min-w-11 text-ink! hover:bg-ink/10"
      dotClass="bg-ink/60"
      activeDotClass="bg-ink"
    >
      {#snippet children({ index }: { index: number })}
        {@const s = slides[index]}
        <figure class="flex flex-col gap-3">
          {#if isFilled.link(s.link)}
            <PrismicLink
              field={s.link}
              class="block"
              aria-label={s.caption || s.image.alt || `Slide ${index + 1}`}
            >
              <PrismicImage
                field={s.image}
                imgixParams={PHOTO_PARAMS}
                widths={[480, 800, 1200]}
                sizes={SIZES}
                alt={s.caption ? "" : undefined}
                class="aspect-video h-auto w-full object-cover"
              />
            </PrismicLink>
          {:else}
            <PrismicImage
              field={s.image}
              imgixParams={PHOTO_PARAMS}
              widths={[480, 800, 1200]}
              sizes={SIZES}
              class="aspect-video h-auto w-full object-cover"
            />
          {/if}
          {#if s.caption}
            <figcaption class="type-card">
              {s.caption}
            </figcaption>
          {/if}
        </figure>
      {/snippet}
    </Slider>
  </ContentBand>
{/if}
