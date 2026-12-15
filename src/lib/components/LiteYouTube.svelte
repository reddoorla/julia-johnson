<script lang="ts">
  import { tick } from "svelte";
  import PlayMark from "./PlayMark.svelte";

  // A YouTube video that costs nothing until it is asked for: a poster button
  // that swaps in the privacy-enhanced (youtube-nocookie.com) player on click.
  // The ADIDAB page carries 23 of these; 23 live iframes on load was most of
  // what made the Squarespace page heavy. At rest the poster reads as an image
  // under a quiet PlayMark, the same as a file video in a gallery.
  let {
    id,
    title,
    poster,
    srcset,
    sizes,
    ratio,
  }: {
    /** The 11-character YouTube id. */
    id: string;
    /** Names the button and the player for screen readers. */
    title: string;
    /** A poster URL. Defaults to YouTube's own thumbnail. */
    poster?: string | null;
    /** Width candidates for `poster`, so a wide player gets a sharp one. */
    srcset?: string;
    /** The poster's rendered width, for the browser's pick from `srcset`. */
    sizes?: string;
    /** Width over height; 16:9 unless given (a Short is 9:16). */
    ratio?: number;
  } = $props();

  let playing = $state(false);
  // The poster button unmounts once the player takes over; focus moves to the
  // iframe so a keyboard visitor is not dropped on the page's <body>.
  let iframeEl: HTMLIFrameElement | undefined = $state();
  const thumb = $derived(poster || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
</script>

<div class="relative w-full bg-black {ratio ? '' : 'aspect-video'}" style:aspect-ratio={ratio}>
  {#if playing}
    <iframe
      bind:this={iframeEl}
      class="absolute inset-0 h-full w-full"
      src="https://www.youtube-nocookie.com/embed/{id}?autoplay=1&rel=0"
      {title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
  {:else}
    <button
      type="button"
      class="group/tile absolute inset-0 h-full w-full cursor-pointer"
      aria-label="Play video: {title}"
      onclick={async () => {
        playing = true;
        await tick();
        iframeEl?.focus();
      }}
    >
      <img
        src={thumb}
        srcset={poster ? srcset : undefined}
        sizes={poster && srcset ? sizes : undefined}
        alt=""
        loading="lazy"
        decoding="async"
        class="h-full w-full object-cover"
      />
      <PlayMark />
    </button>
  {/if}
</div>
