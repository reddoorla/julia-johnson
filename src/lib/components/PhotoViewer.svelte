<script lang="ts" module>
  export interface ViewerPhoto {
    src: string;
    srcset?: string;
    /** Always a real name: the caller supplies a numbered fallback when the
     *  editor left the alt text empty, because an image the visitor opened on
     *  purpose is content, never decoration. */
    alt: string;
    caption?: string | null;
  }
</script>

<script lang="ts">
  import X from "@lucide/svelte/icons/x";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { tick } from "svelte";
  import { swipe } from "$lib/actions/swipe";
  import { lockScroll } from "$lib/utils/scrollLock";

  interface PhotoViewerProps {
    photos: ViewerPhoto[];
    open: boolean;
    /** The photo on show, 0-based. Bindable, so the caller opens on a photo. */
    index?: number;
    /** The dialog's accessible name. */
    label?: string;
  }

  let {
    photos,
    open = $bindable(false),
    index = $bindable(0),
    label = "Photo viewer",
  }: PhotoViewerProps = $props();

  let dialogEl: HTMLDialogElement | undefined = $state();
  const photo = $derived(photos[index]);
  const many = $derived(photos.length > 1);

  // A full-screen dark viewer, composed from reddoor-website's parts (it has
  // no lightbox of its own): InquiryModal's deep backdrop (made opaque: at
  // its 0.88, and even at 0.96, Julia's bone nav and bright tiles ghosted
  // through behind the photo), 0.97 scale-in and
  // corner close; Slideshow's round chevrons and swipe; VideoCard's two-tone
  // focus ring, so a ring shows over a white photo or a black one. It stays a
  // native <dialog>, as Modal.svelte is: showModal() makes the page behind
  // inert and gives Escape and focus restore, which reddoor-website's
  // trapFocus does not (it leaves the background reachable to a screen reader).
  // z-[100] changes nothing on screen: a modal <dialog> paints in the top
  // layer whatever its z-index. It is there for axe, whose stacking model has
  // no top layer: at z auto it put the fixed nav (z-5) over the dialog, could
  // not find the counter's ground, and reported it "incomplete", so the
  // smoke's contrast check passed without measuring anything.
  $effect(() => {
    if (!dialogEl) return;
    if (open && !dialogEl.open) {
      dialogEl.showModal();
      void focusInitial();
    } else if (!open && dialogEl.open) {
      dialogEl.close();
    }
  });

  /** showModal() would focus the first control, the ✕, so the first key a
   *  visitor presses would be the exit. With more than one photo the viewer
   *  opens on Next instead, as Modal.svelte opens on an `[autofocus]` field;
   *  re-asserted a tick later for the same reasons Modal gives. */
  async function focusInitial() {
    await tick();
    if (!dialogEl?.open) return;
    dialogEl.querySelector<HTMLElement>("[autofocus]")?.focus();
  }

  $effect(() => {
    if (!open) return;
    return lockScroll();
  });

  // Fetch the neighbours while the visitor looks at this one, so Next shows a
  // photo rather than an empty stage on a slow connection.
  $effect(() => {
    if (!open || !many || typeof Image === "undefined") return;
    for (const i of [index + 1, index - 1]) {
      const p = photos[(i + photos.length) % photos.length];
      const pre = new Image();
      if (p.srcset) pre.srcset = p.srcset;
      pre.sizes = "100vw";
      pre.src = p.src;
    }
  });

  const step = (by: number) => {
    if (!photos.length) return;
    index = (index + by + photos.length) % photos.length;
  };

  function onkeydown(e: KeyboardEvent) {
    if (!open || !many) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  }

  // The empty dark around the photo closes it, as InquiryModal's backdrop
  // does; the ✕ stays for touch, where nothing says "tap outside".
  function onclick(e: MouseEvent) {
    if (e.target instanceof HTMLElement && e.target.hasAttribute("data-dismiss")) open = false;
  }
</script>

<svelte:window {onkeydown} />

<dialog
  bind:this={dialogEl}
  onclose={() => (open = false)}
  {onclick}
  aria-label={label}
  data-dismiss
  class="photo-viewer z-[100] m-0 h-dvh max-h-none w-full max-w-none border-0 bg-charcoal p-0 text-bone backdrop:bg-transparent"
>
  {#if photo}
    <div class="grid h-full grid-rows-[auto_minmax(0,1fr)]">
      <div class="flex items-center justify-between gap-4 py-2 pr-2 pl-5 md:pr-4 md:pl-8">
        <p class="text-xs tracking-[0.16em] uppercase" aria-live="polite">
          {index + 1} / {photos.length}
        </p>
        <button
          type="button"
          class="flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-bone/15"
          aria-label="Close"
          onclick={() => (open = false)}
        >
          <X size={22} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <figure
        class="grid min-h-0 grid-rows-[minmax(0,1fr)_auto]"
        data-dismiss
        use:swipe={(dir) => step(dir === "left" ? 1 : -1)}
      >
        <div class="relative flex min-h-0 items-center justify-center px-2 md:px-20" data-dismiss>
          {#key index}
            <img
              src={photo.src}
              srcset={photo.srcset}
              sizes="100vw"
              alt={photo.alt}
              class="viewer-photo max-h-full max-w-full object-contain select-none"
              draggable="false"
            />
          {/key}
          {#if many}
            <button
              type="button"
              class="viewer-arrow absolute top-1/2 left-2 -translate-y-1/2 md:left-5"
              aria-label="Previous photo"
              onclick={() => step(-1)}
            >
              <ChevronLeft size={22} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <!-- svelte-ignore a11y_autofocus -->
            <button
              type="button"
              class="viewer-arrow absolute top-1/2 right-2 -translate-y-1/2 md:right-5"
              aria-label="Next photo"
              autofocus
              onclick={() => step(1)}
            >
              <ChevronRight size={22} strokeWidth={1.5} aria-hidden="true" />
            </button>
          {/if}
        </div>
        {#if photo.caption}
          <figcaption
            class="min-h-11 px-5 pt-3 pb-4 text-center text-sm text-bone-muted md:px-8"
            data-dismiss
          >
            {photo.caption}
          </figcaption>
        {:else}
          <div class="min-h-11" data-dismiss></div>
        {/if}
      </figure>
    </div>
  {/if}
</dialog>

<style>
  /* Slideshow's round bordered chevrons, at 44px rather than its 24px, on a
     60% charcoal disc so the glyph reads over a white photo as well as the
     dark ground. Hover fills with rust: a fill, never text (app.css). */
  .viewer-arrow {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 9999px;
    border: 1px solid color-mix(in srgb, var(--color-bone) 60%, transparent);
    background: color-mix(in srgb, var(--color-charcoal) 60%, transparent);
    color: var(--color-bone);
    cursor: pointer;
    transition:
      background-color 200ms,
      color 200ms,
      border-color 200ms;
  }
  .viewer-arrow:hover {
    background: var(--color-rust);
    border-color: var(--color-rust);
    color: var(--color-charcoal);
  }
  /* VideoCard's two-tone ring: bone outline inside a charcoal halo, visible
     on any photo the control sits over. */
  .photo-viewer :global(:focus-visible) {
    outline: 2px solid var(--color-bone);
    outline-offset: 2px;
    box-shadow: 0 0 0 6px var(--color-charcoal);
  }
  /* InquiryModal's entrance: a fade and a 0.97 scale-in. CSS rather than a
     Svelte transition, so a reduced-motion setting changed mid-visit is
     honoured live; each new photo replays it through the {#key}. */
  @media (prefers-reduced-motion: no-preference) {
    .photo-viewer[open] {
      animation: viewer-fade 300ms ease-out;
    }
    .viewer-photo {
      animation: viewer-in 300ms ease-out;
    }
  }
  @keyframes viewer-fade {
    from {
      opacity: 0;
    }
  }
  @keyframes viewer-in {
    from {
      opacity: 0;
      transform: scale(0.97);
    }
  }
</style>
