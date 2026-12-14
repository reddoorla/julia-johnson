<script lang="ts">
  import type { ImageField } from "@prismicio/client";
  import { onMount, tick } from "svelte";
  import { imgix } from "$lib/utils/image";
  import PlayMark from "./PlayMark.svelte";

  // A native video that never autoplays and never preloads: the visitor
  // presses play. `playsinline` keeps iOS from jumping to fullscreen.
  // `crossorigin="anonymous"`: the captions .vtt lives on Prismic's CDN, and a
  // browser loads a cross-origin <track> only for a CORS-mode media element.
  // The CDN answers `access-control-allow-origin: *`, so the video plays too.
  //
  // `gallery`: a tile in a Video grid reads as an image (the operator,
  // 2026-12-14). Until it is played it has no control bar, only its poster
  // under a quiet PlayMark, and the whole tile is one "Play video: <title>"
  // button, so a tap, a click, Enter or Space all start it. From then on the
  // browser's own controls are there, as on any other video. The reel passes
  // no `gallery` and keeps its controls from the start. The quiet tile needs
  // script to play, so the server renders the plain player (controls, no
  // overlay) and the tile turns quiet only once mounted: without JavaScript,
  // or before hydration, a file video still plays (review round 1).
  let {
    src,
    title,
    poster,
    captions,
    ratio,
    gallery = false,
    class: passedClasses = "",
  }: {
    src: string;
    /** Names the video for screen readers. */
    title: string;
    poster?: ImageField | null;
    /** A WebVTT captions file (a .vtt URL), when the video has one. */
    captions?: string | null;
    /** The video's width over height. Without it the frame is 16:9. A portrait
     *  video in a 16:9 frame is pillarboxed, so pass its own shape. */
    ratio?: number;
    /** A gallery tile: no controls until the visitor plays it. */
    gallery?: boolean;
    class?: string;
  } = $props();

  const posterUrl = $derived(poster?.url ? imgix(poster.url, { w: 1600 }) : undefined);

  let videoEl: HTMLVideoElement | undefined = $state();
  let started = $state(false);
  let mounted = $state(false);
  // A visitor may start the server-rendered player before hydration (a slow
  // phone), or start a quiet tile some other way (media keys, Picture in
  // Picture). Either way it is started: it keeps its controls and stays
  // announced (review round 2). So is one a keyboard visitor has already
  // tabbed onto: going quiet under them would drop their focus to <body>
  // (review round 3).
  onMount(() => {
    const inUse =
      videoEl && (!videoEl.paused || videoEl.currentTime > 0 || document.activeElement === videoEl);
    if (inUse) started = true;
    mounted = true;
  });
  // At rest: a gallery tile, hydrated, not yet played.
  const quiet = $derived(gallery && mounted && !started);

  // Play from the press itself, so the browser counts it as the visitor's
  // gesture. If it still refuses (a codec it cannot play), the controls are
  // up by then and say so. Focus moves to the video as its button unmounts,
  // so a keyboard visitor lands on the controls rather than the page's <body>.
  async function start() {
    const playing = videoEl?.play();
    playing?.catch(() => {});
    started = true;
    await tick();
    videoEl?.focus();
  }
</script>

{#snippet player(frameClasses: string)}
  <!-- svelte-ignore a11y_media_has_caption -->
  <video
    bind:this={videoEl}
    class="block w-full bg-black object-contain {ratio ? '' : 'aspect-video'} {frameClasses}"
    style:aspect-ratio={ratio}
    {src}
    poster={posterUrl}
    controls={!quiet}
    preload="none"
    playsinline
    crossorigin="anonymous"
    aria-label={title}
    aria-hidden={quiet ? "true" : undefined}
    onplay={() => (started = true)}
  >
    {#if captions}
      <track kind="captions" src={captions} srclang="en" label="English" default />
    {/if}
  </video>
{/snippet}

{#if gallery}
  <div class="relative {passedClasses}">
    {@render player("h-full")}
    {#if quiet}
      <!-- The video is hidden from assistive tech while at rest, so the tile
           is announced once, as this button. -->
      <button
        type="button"
        class="group/tile absolute inset-0 h-full w-full cursor-pointer"
        aria-label="Play video: {title}"
        onclick={start}
      >
        <PlayMark />
      </button>
    {/if}
  </div>
{:else}
  {@render player(passedClasses)}
{/if}
