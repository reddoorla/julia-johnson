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
  contentClass="max-w-7xl px-5 py-8 md:px-8 md:py-16"
>
  {#if src}
    <!-- text-charcoal: the video's focus ring (currentColor) lands on this bone
         frame, so it is charcoal here. -->
    <div class="bg-bone p-3 text-charcoal md:p-6">
      <NativeVideo
        {src}
        {title}
        poster={slice.primary.poster}
        captions={videoUrl(slice.primary.captions)}
      />
    </div>
  {/if}
</ContentBand>
