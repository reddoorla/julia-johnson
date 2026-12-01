<script lang="ts">
  import { isFilled, type Content } from "@prismicio/client";
  import type { SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import LiteYouTube from "$lib/components/LiteYouTube.svelte";
  import NativeVideo from "$lib/components/NativeVideo.svelte";
  import { embedYoutubeId, videoUrl } from "$lib/media/video";
  import { imgix } from "$lib/utils/image";

  let { slice }: SliceComponentProps<Content.VideoGridSlice> = $props();

  type Tile =
    | {
        kind: "file";
        src: string;
        title: string;
        poster: Content.VideoGridSliceDefaultPrimaryVideosItem["poster"];
        captions: string | null;
      }
    | { kind: "youtube"; id: string; title: string; poster: string | null };

  // A tile is a native file when one is set, else a YouTube embed; a row with
  // neither is skipped.
  const tiles = $derived(
    (slice.primary.videos ?? []).flatMap((v, i): Tile[] => {
      const title = v.title || `Video ${i + 1}`;
      const src = videoUrl(v.video);
      if (src)
        return [{ kind: "file", src, title, poster: v.poster, captions: videoUrl(v.captions) }];
      const id = embedYoutubeId(v.embed);
      if (id) {
        const poster = isFilled.image(v.poster) ? imgix(v.poster.url, { w: 960 }) : null;
        return [{ kind: "youtube", id, title, poster }];
      }
      return [];
    }),
  );

  // 2-up from 390 when the editor asks for more than one column: the
  // 23-tile ADIDAB wall was 11,889px tall stacked 1-up (defect 4).
  const columnClasses = {
    "1": "grid-cols-1",
    "2": "grid-cols-2",
    "3": "grid-cols-2 lg:grid-cols-3",
    "4": "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
  } as const;
  const columns = $derived(columnClasses[slice.primary.columns ?? "2"] ?? columnClasses["2"]);
</script>

{#if tiles.length}
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    {#if slice.primary.heading}
      <h2 class="mb-6 font-heading text-3xl md:text-4xl">{slice.primary.heading}</h2>
    {/if}
    <ul class="grid gap-2 md:gap-4 {columns}">
      {#each tiles as tile, i (i)}
        <li>
          {#if tile.kind === "file"}
            <NativeVideo
              src={tile.src}
              title={tile.title}
              poster={tile.poster}
              captions={tile.captions}
            />
          {:else}
            <LiteYouTube id={tile.id} title={tile.title} poster={tile.poster} />
          {/if}
        </li>
      {/each}
    </ul>
  </ContentBand>
{/if}
