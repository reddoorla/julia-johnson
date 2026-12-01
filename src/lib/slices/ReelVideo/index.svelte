<script lang="ts">
  import type { Content } from "@prismicio/client";
  import type { SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import NativeVideo from "$lib/components/NativeVideo.svelte";
  import { videoUrl } from "$lib/media/video";

  let { slice }: SliceComponentProps<Content.ReelVideoSlice> = $props();
  const src = $derived(videoUrl(slice.primary.video));
  const title = $derived(slice.primary.title || "Video");
</script>

<!-- The home reel: one video in a bone frame on charcoal. The frame is the
     Squarespace site's own look; the 12px of bone at 390 (24px from md) is
     what reads as a frame rather than a border. -->
<ContentBand
  sliceType={slice.slice_type}
  variation={slice.variation}
  contentClass="max-w-7xl px-5 py-8 md:px-8"
>
  {#if src}
    <!-- text-charcoal: the video's focus ring (currentColor) lands on this bone
         frame, so it is charcoal here. -->
    <!-- From md up the home page is one screen: the frame's width is set from
         the screen's height, so nav + reel + footer fit without a scroll.
         30rem is the nav (6rem), this band's padding (4rem), the frame
         (3rem) and the footer (16.2rem), rounded up; the 3rem added back is
         the frame's own padding. Below 32rem wide it stops shrinking, so a
         very short laptop scrolls rather than shows a postage stamp. -->
    <div
      class="mx-auto bg-bone p-3 text-charcoal md:max-w-[max(32rem,calc((100dvh-30rem)*16/9+3rem))] md:p-6"
    >
      <NativeVideo
        {src}
        {title}
        poster={slice.primary.poster}
        captions={videoUrl(slice.primary.captions)}
      />
    </div>
  {/if}
</ContentBand>
