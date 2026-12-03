<script lang="ts">
  import { SliceZone } from "@prismicio/svelte";
  import { components } from "$lib/slices";
  import FirstVisitIntro from "$lib/components/FirstVisitIntro.svelte";
  import ContactSheet from "$lib/home/ContactSheet.svelte";
  import { videoUrl } from "$lib/media/video";

  let { data } = $props();

  // The first-visit intro plays the home page's own reel: its first ReelVideo
  // slice. No reel, no intro (the head script's cover then never shows, as the
  // cover is this component's).
  const reel = $derived(
    data.page.data.slices.find((s) => s.slice_type === "reel_video") as
      Extract<(typeof data.page.data.slices)[number], { slice_type: "reel_video" }> | undefined,
  );
  const reelSrc = $derived(reel ? videoUrl(reel.primary.video) : null);
</script>

<!-- The page's one h1. Her pages open on display type, a reel or a grid rather
     than a title line, so it is for screen readers and search only. -->
{#if data.title}<h1 class="sr-only">{data.title}</h1>{/if}
<!-- The work first (Julia's notes, 2026-12-03), then the reel under it. -->
<ContactSheet projects={data.projects} nairobiCover={data.nairobiCover} />
<SliceZone slices={data.page.data.slices} {components} context={{ compactReel: true }} />
{#if reel && reelSrc}
  <FirstVisitIntro
    src={reelSrc}
    title={reel.primary.title || "Production reel"}
    poster={reel.primary.poster}
    captions={videoUrl(reel.primary.captions)}
  />
{/if}
