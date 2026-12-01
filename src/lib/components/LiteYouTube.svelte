<script lang="ts">
  import Play from "@lucide/svelte/icons/play";

  // A YouTube video that costs nothing until it is asked for: a poster button
  // that swaps in the privacy-enhanced (youtube-nocookie.com) player on click.
  // The ADIDAB page carries 23 of these; 23 live iframes on load was most of
  // what made the Squarespace page heavy.
  let {
    id,
    title,
    poster,
  }: {
    /** The 11-character YouTube id. */
    id: string;
    /** Names the button and the player for screen readers. */
    title: string;
    /** A poster URL. Defaults to YouTube's own thumbnail. */
    poster?: string | null;
  } = $props();

  let playing = $state(false);
  const thumb = $derived(poster || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
</script>

<div class="relative aspect-video w-full overflow-hidden bg-black">
  {#if playing}
    <iframe
      class="absolute inset-0 h-full w-full"
      src="https://www.youtube-nocookie.com/embed/{id}?autoplay=1&rel=0"
      {title}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
    ></iframe>
  {:else}
    <button
      type="button"
      class="group absolute inset-0 h-full w-full cursor-pointer focus-visible:outline-offset-[-4px]"
      aria-label="Play video: {title}"
      onclick={() => (playing = true)}
    >
      <img
        src={thumb}
        alt=""
        loading="lazy"
        decoding="async"
        class="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
      />
      <span
        class="absolute top-1/2 left-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-bone text-charcoal shadow-lg"
        aria-hidden="true"
      >
        <Play size={24} fill="currentColor" />
      </span>
    </button>
  {/if}
</div>
