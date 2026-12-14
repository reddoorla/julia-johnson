<script lang="ts">
  import type { Content } from "@prismicio/client";
  import type { SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import NativeVideo from "$lib/components/NativeVideo.svelte";
  import { videoUrl } from "$lib/media/video";

  // context.oneScreen is set by the home route only (its SliceZone).
  let {
    slice,
    context,
  }: SliceComponentProps<Content.ReelVideoSlice, { oneScreen?: boolean } | undefined> = $props();
  const src = $derived(videoUrl(slice.primary.video));
  const title = $derived(slice.primary.title || "Video");
  const frameClass = "mx-auto bg-white p-3 text-black md:p-6";
  const oneScreenClass =
    "md:max-w-[max(20rem,calc((100svh-17.5rem)*16/9+3rem))] lg:max-w-[max(20rem,calc((100svh-19rem)*16/9+3rem))]";
</script>

<!-- Below md the reel is centred in the space between the nav and the
     footer: a 16:9 frame on a phone left about 390px of black under it at
     390×844. main becomes a column for it in app.css.
     The home reel: one video in a white frame on black. The frame is the
     Squarespace site's own look; the 12px of white at 390 (24px from md) is
     what reads as a frame rather than a border. -->
<ContentBand
  sliceType={slice.slice_type}
  variation={slice.variation}
  sectionClass="max-md:flex max-md:flex-1 max-md:flex-col max-md:justify-center"
  contentClass="max-w-7xl px-5 py-8 md:px-8"
>
  {#if src}
    <!-- text-black: the video's focus ring (currentColor) lands on this white
         frame, so it is black here. -->
    <!-- On the home page (context.oneScreen) the page is one screen from md
         up: the frame's width is set from the window's height, so nav + reel
         + footer fit without a scroll. Elsewhere the frame takes its normal
         width. The budget is the nav (4.5rem at md, 6rem from lg), this band's
         padding (4rem), the frame (3rem) and the footer (85px, 5.3rem, since
         the UX pass made it one row), rounded up: 17.5rem at md, 19rem from lg;
         the 3rem added back is the frame's own padding. svh, not dvh, so the
         width holds still while a tablet's toolbar slides. Below 20rem wide it
         stops shrinking: a window under about 450px tall scrolls rather than
         shows a postage stamp. -->
    <div class={context?.oneScreen ? `${frameClass} ${oneScreenClass}` : frameClass}>
      <NativeVideo
        {src}
        {title}
        poster={slice.primary.poster}
        captions={videoUrl(slice.primary.captions)}
      />
    </div>
  {/if}
</ContentBand>
