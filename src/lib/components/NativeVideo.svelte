<script lang="ts">
  import type { ImageField } from "@prismicio/client";
  import { imgix } from "$lib/utils/image";

  // A native video that never autoplays and never preloads: the visitor
  // presses play. `playsinline` keeps iOS from jumping to fullscreen.
  // `crossorigin="anonymous"`: the captions .vtt lives on Prismic's CDN, and a
  // browser loads a cross-origin <track> only for a CORS-mode media element.
  // The CDN answers `access-control-allow-origin: *`, so the video plays too.
  let {
    src,
    title,
    poster,
    captions,
    class: passedClasses = "",
  }: {
    src: string;
    /** Names the video for screen readers. */
    title: string;
    poster?: ImageField | null;
    /** A WebVTT captions file (a .vtt URL), when the video has one. */
    captions?: string | null;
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
  crossorigin="anonymous"
  aria-label={title}
>
  {#if captions}
    <track kind="captions" src={captions} srclang="en" label="English" default />
  {/if}
</video>
