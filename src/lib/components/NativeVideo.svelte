<script lang="ts">
  import type { ImageField } from "@prismicio/client";
  import { imgix } from "$lib/utils/image";

  // A native video that never autoplays and never preloads: the visitor
  // presses play. `playsinline` keeps iOS from jumping to fullscreen.
  let {
    src,
    title,
    poster,
    class: passedClasses = "",
  }: {
    src: string;
    /** Names the video for screen readers. */
    title: string;
    poster?: ImageField | null;
    class?: string;
  } = $props();

  const posterUrl = $derived(poster?.url ? imgix(poster.url, { w: 1600 }) : undefined);
</script>

<!-- svelte-ignore a11y_media_has_caption -->
<video
  class="block aspect-video w-full bg-black object-contain {passedClasses}"
  {src}
  poster={posterUrl}
  controls
  preload="none"
  playsinline
  aria-label={title}
></video>
