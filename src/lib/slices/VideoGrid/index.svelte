<script lang="ts">
  import { gridHeaderClass, isGridIntro } from "$lib/utils/headerFace";
  import { isFilled, type Content } from "@prismicio/client";
  import type { SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import LiteYouTube from "$lib/components/LiteYouTube.svelte";
  import MediaRows from "$lib/components/MediaRows.svelte";
  import NativeVideo from "$lib/components/NativeVideo.svelte";
  import {
    packRows,
    ratioOf,
    rowSizes,
    type PackOptions,
    type Placed,
    type Row,
  } from "$lib/media/rows";
  import { embedYoutubeId, videoUrl } from "$lib/media/video";
  import { imgix, srcset } from "$lib/utils/image";

  let { slice }: SliceComponentProps<Content.VideoGridSlice> = $props();

  type Item = Content.VideoGridSliceDefaultPrimaryVideosItem;
  type Tile = { ratio: number; feature: boolean; title: string } & (
    | { kind: "file"; src: string; poster: Item["poster"]; captions: string | null }
    | {
        kind: "youtube";
        id: string;
        poster: string | null;
        posterSet?: string;
        posterRatio?: number;
      }
  );

  // A video's shape: the editor's choice, else a YouTube Short's 9:16, else
  // the poster's (the posters were cut from the videos), else 16:9. A
  // portrait video framed 16:9 is pillarboxed, which is what this replaced.
  // The rows' height cap, in svh for MediaRows and in vh for the posters'
  // `sizes` (vh is the larger, so a claim never falls short of the frame).
  const ROW_CAP_VH = 80;
  const POSTER_WIDTHS = [480, 768, 960, 1440, 1920, 2560];
  const shapes: Record<string, number> = { "16:9": 16 / 9, "9:16": 9 / 16, "4:5": 4 / 5, "1:1": 1 };
  const ratioFor = (v: Item) => {
    if (v.shape && shapes[v.shape]) return shapes[v.shape];
    if (/\/shorts\//.test(v.embed?.embed_url ?? "")) return 9 / 16;
    const d = isFilled.image(v.poster) ? v.poster.dimensions : null;
    return ratioOf(d?.width, d?.height);
  };

  // A tile is a native file when one is set, else a YouTube embed; a row with
  // neither is skipped.
  const tiles = $derived(
    (slice.primary.videos ?? []).flatMap((v, i): Tile[] => {
      const base = { ratio: ratioFor(v), feature: false, title: v.title || `Video ${i + 1}` };
      const src = videoUrl(v.video);
      if (src)
        return [{ ...base, kind: "file", src, poster: v.poster, captions: videoUrl(v.captions) }];
      const id = embedYoutubeId(v.embed);
      if (id) {
        const filled = isFilled.image(v.poster);
        const poster = filled ? imgix(v.poster.url, { w: 960 }) : null;
        // 960 in the ladder: a tile in a row of three at 1280 on a 2x screen
        // needs 812px, and the default ladder's next step is 1024.
        const posterSet = filled ? srcset(v.poster.url, POSTER_WIDTHS) : undefined;
        const d = filled ? v.poster.dimensions : null;
        const posterRatio = d ? d.width / d.height : undefined;
        return [{ ...base, kind: "youtube", id, poster, posterSet, posterRatio }];
      }
      return [];
    }),
  );

  // A story's videos get weight: a landscape opener is a band of its own (when
  // there are three or more, unless it would leave the last landscape alone or
  // need the slack fold: below), and the rest run in rows at their own shapes (portraits side by side, never
  // taller than the screen). On a phone each video takes the full width.
  //
  // A wall (ADIDAB's 28) shows its opener and two rows of three, and folds
  // the rest under "Show more": a native <details>, so it opens without
  // JavaScript. On a phone a wall's landscape videos pair up: stacked 1-up,
  // ADIDAB was 11,889px tall on Squarespace (defect 4).
  const WALL = 10;
  const SHOWN = 7;
  const wall = $derived(tiles.length >= WALL);
  const story: PackOptions<Tile> = {
    maxPerRow: 3,
    targets: [2],
    maxSum: 3.8,
    // Three 16:9 videos (5.33) may share the last row rather than leave one
    // alone: the wall's own density.
    loneSlack: 1.45,
    phonePair: () => false,
  };
  const grid: PackOptions<Tile> = {
    maxPerRow: 3,
    targets: [5],
    maxSum: 5.4,
    // ADIDAB's wall is all 16:9: pairing from the start keeps band, pair,
    // band at 390, rather than two bands back to back.
    pairFrom: "start",
    phonePair: (t) => t.ratio >= 1.2,
  };
  // Two videos share a row rather than stack as two bands. A band that would
  // leave the story's last landscape alone, or squeeze it into a short row of
  // three (a band, a pair, then one: four landscapes), gives way when the
  // story then packs within maxSum: the four run as two pairs. A lone
  // portrait keeps its row, where it stands at the cap (WWE 2K).
  const marked = $derived(
    tiles.map((t, i) => ({ ...t, feature: i === 0 && t.ratio > 1 && tiles.length !== 2 })),
  );
  const shown = $derived(wall ? marked.slice(0, SHOWN) : marked);
  const rest = $derived(wall ? marked.slice(SHOWN) : []);
  const leavesOneAlone = (rows: Row<Tile>[]) => {
    const [prev, last] = rows.slice(-2);
    return (
      rows.length > 2 && !prev.feature && last.items.length === 1 && last.items[0].item.ratio > 1
    );
  };
  const shownRows = $derived.by(() => {
    if (wall) return packRows(shown, grid);
    const banded = packRows(shown, story);
    const strained = (rows: Row<Tile>[]) =>
      leavesOneAlone(rows) || rows.some((r) => r.sum > story.maxSum);
    if (!banded[0]?.feature || !strained(banded)) return banded;
    const unbanded = packRows(
      shown.map((t) => ({ ...t, feature: false })),
      story,
    );
    return strained(unbanded) ? banded : unbanded;
  });
  const restRows = $derived(packRows(rest, grid));
</script>

{#snippet video(placed: Placed<Tile>, row: Row<Tile>)}
  {@const tile = placed.item}
  {#if tile.kind === "file"}
    <NativeVideo
      src={tile.src}
      title={tile.title}
      poster={tile.poster}
      captions={tile.captions}
      ratio={tile.ratio}
      gallery
      class="h-full"
    />
  {:else}
    <LiteYouTube
      id={tile.id}
      title={tile.title}
      poster={tile.poster}
      srcset={tile.posterSet}
      sizes={rowSizes(placed, row, { capVh: ROW_CAP_VH, imageRatio: tile.posterRatio })}
      ratio={tile.ratio}
    />
  {/if}
{/snippet}

{#if tiles.length}
  <ContentBand
    sliceType={slice.slice_type}
    variation={slice.variation}
    contentClass="@container max-w-7xl px-5 py-8 md:px-8 md:py-12"
  >
    {#if slice.primary.heading}
      <!-- A name is a section header, left-aligned in the display capitals; a
         sentence is intermediary copy, centred in the body face like a title
         block's text (`gridHeaderClass`). -->
      <h2
        class="mb-6 {gridHeaderClass(slice.primary.heading)} {isGridIntro(slice.primary.heading)
          ? 'mx-auto max-w-3xl text-center'
          : ''}"
        aria-label={slice.primary.heading}
      >
        {slice.primary.heading}
      </h2>
    {/if}
    <MediaRows rows={shownRows} cap="{ROW_CAP_VH}svh">
      {#snippet cell(placed, row)}{@render video(placed, row)}{/snippet}
    </MediaRows>
    {#if rest.length}
      <details class="group mt-3 md:mt-4">
        <summary
          class="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 border border-ink/60 px-5 text-sm tracking-widest uppercase hover:bg-ink hover:text-ground [&::-webkit-details-marker]:hidden"
        >
          <span class="group-open:hidden">Show {rest.length} more videos</span>
          <span class="hidden group-open:inline">Show fewer videos</span>
        </summary>
        <MediaRows rows={restRows} cap="{ROW_CAP_VH}svh" class="mt-3 md:mt-4">
          {#snippet cell(placed, row)}{@render video(placed, row)}{/snippet}
        </MediaRows>
      </details>
    {/if}
  </ContentBand>
{/if}
