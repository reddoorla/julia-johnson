<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import RichTextBody from "$lib/components/RichTextBody.svelte";

  let { slice }: SliceComponentProps<Content.CaseStudyGridSlice> = $props();

  // A card needs somewhere to go: an unpublished or deleted case study (a
  // broken link, or one the resolver gave no url) is left out rather than
  // drawn as a dead tile.
  type Linked = {
    link_type: "Document";
    url?: string;
    uid?: string;
    isBroken?: boolean;
    data?: Partial<Pick<Content.CaseStudyDocument["data"], "title" | "thumbnail">>;
  };
  const cards = $derived(
    (slice.primary.case_studies ?? [])
      .map((row) => row.case_study)
      .filter((link) => isFilled.contentRelationship(link))
      .map((link) => link as unknown as Linked)
      .filter((link) => !link.isBroken && !!link.url)
      .map((link) => ({
        href: link.url as string,
        title: link.data?.title || link.uid || "",
        thumbnail: link.data?.thumbnail,
      })),
  );
</script>

<section data-slice-type={slice.slice_type} data-slice-variation={slice.variation} class="w-full">
  {#if slice.primary.eyebrow || isFilled.richText(slice.primary.intro)}
    <!-- Tight title band: on Squarespace one line of intro sat in about 200px
         of empty green (defect 3). The green is retired (brand sheet); the band
         is the sheet's surface, one step off the black page. -->
    <div class="bg-surface text-white">
      <div class="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-12">
        {#if slice.primary.eyebrow}
          <h2 class="font-heading text-3xl leading-tight md:text-5xl">{slice.primary.eyebrow}</h2>
        {/if}
        {#if isFilled.richText(slice.primary.intro)}
          <div class="mt-3 max-w-3xl text-base md:text-lg">
            <RichTextBody field={slice.primary.intro} />
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if cards.length}
    <ContentBand contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12">
      <ul class="grid gap-x-6 gap-y-8 sm:grid-cols-2 md:gap-y-12">
        {#each cards as card (card.href)}
          <li>
            <a href={card.href} class="group block">
              <div class="aspect-video overflow-hidden bg-black">
                {#if card.thumbnail && isFilled.image(card.thumbnail)}
                  <PrismicImage
                    field={card.thumbnail}
                    alt=""
                    widths={[480, 800, 1200]}
                    sizes="(min-width: 560px) 50vw, 100vw"
                    class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                {/if}
              </div>
              <h3
                class="mt-3 font-heading text-2xl leading-tight group-hover:underline md:text-3xl"
              >
                {card.title}
              </h3>
            </a>
          </li>
        {/each}
      </ul>
    </ContentBand>
  {/if}
</section>
