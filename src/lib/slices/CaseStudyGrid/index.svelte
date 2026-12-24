<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import { PrismicImage, type SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import RichTextBody from "$lib/components/RichTextBody.svelte";
  import CaseTitle from "$lib/components/CaseTitle.svelte";
  import { photoParams } from "$lib/utils/image";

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
    <div class="bg-surface text-ink">
      <div class="mx-auto max-w-7xl px-5 py-8 md:px-8 md:py-12">
        {#if slice.primary.eyebrow}
          <!-- Her spec: the eyebrow ("Selected Case Studies & Franchises") is a
               kicker, and the positioning statement under it is the H2-sized
               banner in Space Grotesk. The eyebrow stays the heading. -->
          <h2 class="type-kicker" aria-label={slice.primary.eyebrow}>{slice.primary.eyebrow}</h2>
        {/if}
        {#if isFilled.richText(slice.primary.intro)}
          <div class="mt-4 max-w-[30em] type-banner">
            <RichTextBody field={slice.primary.intro} />
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if cards.length}
    <ContentBand contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12">
      <!-- The first card leads, full width from sm: seven cards read 1 + 3
           rows of 2 rather than 2-2-2-1, as a portfolio opens on its best
           piece. Each title is her "Name - Role", set as the name and a muted
           kicker (CaseTitle): every name in the display face, the lead's a step
           up. -->
      <ul class="grid gap-x-6 gap-y-10 sm:grid-cols-2 md:gap-y-14">
        {#each cards as card, i (card.href)}
          {@const lead = i === 0}
          <!-- @container: a title sizes to its card (app.css). -->
          <li class="@container {lead ? 'sm:col-span-2' : ''}">
            <!-- Named with her title as written: Chrome puts the capitals of a
                 text-transform into a name from content (julia-johnson#36). -->
            <a href={card.href} class="group block" aria-label={card.title || undefined}>
              <div
                class="relative aspect-video overflow-hidden bg-black {lead
                  ? 'sm:aspect-[21/9]'
                  : ''}"
              >
                {#if card.thumbnail && isFilled.image(card.thumbnail)}
                  <PrismicImage
                    field={card.thumbnail}
                    imgixParams={photoParams(card.thumbnail.url)}
                    alt=""
                    widths={lead ? [640, 960, 1280, 1920, 2560] : [480, 800, 1200]}
                    sizes={lead
                      ? "(min-width: 1280px) 1216px, 100vw"
                      : "(min-width: 560px) 50vw, 100vw"}
                    class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                {/if}
                <!-- Her card legibility note: the frame darkens from the bottom. -->
                <div class="card-shade pointer-events-none absolute inset-0" data-card-shade></div>
              </div>
              <!-- The heading too: heading navigation reads its own name. -->
              <h3 class="mt-4" aria-label={card.title || undefined}>
                <CaseTitle
                  title={card.title}
                  nameClass="group-hover:underline"
                  displayClass={lead ? "type-display" : "type-display-card"}
                />
              </h3>
            </a>
          </li>
        {/each}
      </ul>
    </ContentBand>
  {/if}
</section>
