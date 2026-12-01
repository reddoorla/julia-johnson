<script lang="ts" module>
  // A full-screen dark photo viewer (lightbox) for a gallery: counter, ✕,
  // Previous/Next, arrow keys and swipe; pass `photos`, bind `open` and
  // `index`.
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
  // Composed from parts of reddoor-website, which has no lightbox of its
  // own: InquiryModal's deep backdrop (made opaque: at its 0.88, and even
  // at 0.96, Julia's bone nav and bright tiles ghosted through behind the
  // photo), 0.97 scale-in and corner close; Slideshow's round chevrons and
  // swipe; VideoCard's two-tone focus ring, so a ring shows over a white photo
  // or a black one. It stays a native <dialog>, as Modal.svelte is:
  // showModal() makes the page behind inert and gives Escape and focus
  // restore, which reddoor-website's trapFocus does not (it leaves the
  // background reachable to a screen reader).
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
   *  re-asserted a tick later for the same reasons Modal gives.
   *
   *  Without scrolling: in round 2's layout focusing Next scrolled a short
   *  screen's dialog 120px, so a landscape phone opened with the ✕ and the
   *  photo's top off screen. Since round 3 Next lies over the photo there,
   *  so no test can turn this guard red (M10), with or without a caption
   *  (round 5): it is kept as cheap insurance against a layout change, and
   *  the dialog is put back at its top in case showModal()'s own focus
   *  scrolled. */
  async function focusInitial() {
    await tick();
    const el = dialogEl;
    if (!el?.open) return;
    const target = el.querySelector<HTMLElement>("[autofocus]");
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
    el.scrollTop = 0;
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
    if (!open || !many || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
  }

  // The empty dark around the photo closes it, as InquiryModal's backdrop
  // does; the ✕ stays for touch, where nothing says "tap outside". Both the
  // press and the release must land on the dark. A click goes to the nearest
  // element holding both, so a slip off the photo's edge, either way, would
  // otherwise arrive on the stage and close the viewer (review rounds 1, 2).
  const dismissable = (t: EventTarget | null) =>
    t instanceof HTMLElement && t.hasAttribute("data-dismiss");
  let pressedOnDark = false;
  let releasedOnDark = false;
  function onpointerdown(e: PointerEvent) {
    pressedOnDark = dismissable(e.target);
    revealOnSettle = false;
  }
  function onpointerup(e: PointerEvent) {
    releasedOnDark = dismissable(e.target);
  }
  function onclick(e: MouseEvent) {
    if (pressedOnDark && releasedOnDark && dismissable(e.target)) open = false;
  }

  // A focus change during a keyboard scroll: Chromium animates the scroll, and
  // a Shift+Tab within ~120ms of an ArrowDown left Previous under the short
  // screen's band, because the running scroll overrode the focus scroll that
  // honours `scroll-padding-top` (review round 6). So for a second after a
  // focus change, every `scrollend` reveals the focused control: Chromium
  // fires one mid-animation, so a single reveal missed at a 60-110ms gap,
  // and a flag with no expiry snapped back a later screen reader or
  // find-in-page scroll to the caption (round 7). The visitor's own
  // scrolling (a key, a wheel, a press) cancels it, or the first such
  // scroll would be pulled back toward the focused control. No test turns
  // that cancel red.
  let revealOnSettle = false;
  const scrollKeys = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
  let revealUntil = 0;
  function onfocusin() {
    revealOnSettle = true;
    revealUntil = performance.now() + 1000;
  }
  function ondialogkeydown(e: KeyboardEvent) {
    if (scrollKeys.has(e.key)) revealOnSettle = false;
  }
  function onscrollend() {
    if (!revealOnSettle || performance.now() > revealUntil) return;
    const a = document.activeElement;
    if (a instanceof HTMLElement && a !== dialogEl && dialogEl?.contains(a))
      a.scrollIntoView({ block: "nearest" });
  }

  // The live region speaks the photo's description with its number: focus
  // stays on Next while paging, so without it a screen reader hears "2 / 30"
  // and never what the photo shows. It also describes the dialog, so the
  // first photo is read on open.
  const spoken = $derived(photo ? `${index + 1} of ${photos.length}, ${photo.alt}` : "");
  const uid = $props.id();
  const statusId = `${uid}-status`;
</script>

<svelte:window {onkeydown} />

<!-- z-[100] changes nothing on screen: a modal <dialog> paints in the top
     layer whatever its z-index. It is there for axe, whose stacking model
     has no top layer: at z auto it put the fixed nav (z-50) over the
     dialog, could not find the counter's ground, and reported it
     "incomplete", so the smoke's contrast check passed unmeasured. -->
<dialog
  bind:this={dialogEl}
  onclose={() => (open = false)}
  {onclick}
  {onpointerdown}
  {onpointerup}
  {onfocusin}
  {onscrollend}
  onkeydown={ondialogkeydown}
  onwheel={() => (revealOnSettle = false)}
  aria-label={label}
  aria-describedby={statusId}
  tabindex="-1"
  data-dismiss
  class="photo-viewer z-[100] m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-charcoal p-0 text-bone backdrop:bg-transparent"
>
  <!-- Rendered only while open: an <img> inside a closed <dialog> still
       downloads, and at srcset's 2880w that was a large file on every load. -->
  {#if open && photo}
    <div class="viewer-body grid h-full grid-rows-[auto_minmax(0,1fr)]">
      <div
        class="viewer-bar flex items-center justify-between gap-4 py-2 pr-2 pl-5 md:pr-4 md:pl-8"
        data-dismiss
      >
        <!-- One spoken string, built in script, so no markup whitespace
             lands in it ("3 / 30 , …" in round 3); the visible digits are
             hidden from the accessibility tree so they are not read twice. -->
        <p
          id={statusId}
          class="viewer-count text-xs tracking-widest"
          aria-live="polite"
          aria-atomic="true"
        >
          <span aria-hidden="true">{index + 1} / {photos.length}</span><span class="sr-only">
            {spoken}
          </span>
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
        class="viewer-figure grid min-h-0 grid-rows-[minmax(0,1fr)_auto]"
        data-dismiss
        use:swipe={(dir) => step(dir === "left" ? 1 : -1)}
      >
        <div
          class="viewer-stage relative flex min-h-0 items-center justify-center px-2 md:px-20"
          data-dismiss
        >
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
              class="viewer-arrow top-[calc(100%+0.5rem)] left-3 md:top-1/2 md:left-5 md:-translate-y-1/2"
              aria-label="Previous photo"
              onclick={() => step(-1)}
            >
              <ChevronLeft size={22} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <!-- svelte-ignore a11y_autofocus -->
            <button
              type="button"
              class="viewer-arrow top-[calc(100%+0.5rem)] right-3 md:top-1/2 md:right-5 md:-translate-y-1/2"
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
            class="min-h-[3.75rem] px-16 pt-3 pb-4 text-center text-sm text-bone-muted md:min-h-11 md:px-8"
            data-dismiss
          >
            {photo.caption}
          </figcaption>
        {:else}
          <div class="viewer-spacer min-h-[3.75rem] md:min-h-11" data-dismiss></div>
        {/if}
      </figure>
    </div>
  {/if}
</dialog>

<style>
  /* Slideshow's round bordered chevrons, at 44px rather than its 24px, on a
     60% charcoal disc so the glyph reads over a white photo as well as the
     dark ground (over white the disc is 4.45:1 and the glyph on it 3.95:1,
     where the 60% bone rim alone would not show). Below md they sit in the
     row under the photo, either side of any caption, so they cover none of
     it; from md, and on any short screen, they sit over its sides. Hover
     fills with rust: a fill, never text (app.css). */
  .viewer-arrow {
    position: absolute;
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
  /* A short screen (a landscape phone, or 400% zoom: 1280×800 is 320×200)
     cannot stack a bar, the photo, the arrows and a caption: the photo
     shrank to 35×52px (round 1), then a full-height photo pushed Next and
     the photo's foot below the fold (rounds 2 and 3). There the photo takes
     the whole screen, the bar lies over its top on a 70% charcoal band, and
     the arrows over its sides, so on open every control and the whole photo
     are in view; only a caption, if there is one, scrolls below.
     Round 4: the band is pinned and lets a tap or a swipe through to the
     photo under it (only its counter and ✕ take the pointer), with no empty
     spacer to scroll into, and the arrows are moved up once (the md utility
     already sets `translate`, so a `transform` here moved them twice). */
  @media (max-height: 30rem) {
    /* Keyboard scrolling must not park a focused arrow under the band
       (round 5: Previous under the counter, Next under the ✕). */
    .photo-viewer {
      scroll-padding-top: 3.75rem;
    }
    .viewer-body,
    .viewer-figure {
      display: block;
      height: auto;
    }
    .viewer-bar {
      position: fixed;
      inset: 0 0 auto;
      z-index: 1;
      pointer-events: none;
      background: color-mix(in srgb, var(--color-charcoal) 70%, transparent);
    }
    .viewer-bar > :global(*) {
      pointer-events: auto;
    }
    /* An opaque chip, so the counter's ground is known whatever the photo
       under the band (axe left it unmeasured over a photo at 320×200). */
    .viewer-count {
      padding: 0.125rem 0.5rem;
      border-radius: 9999px;
      background: var(--color-charcoal);
    }
    .viewer-spacer {
      display: none;
    }
    .viewer-stage {
      height: 100dvh;
    }
    .viewer-arrow {
      top: 50%;
      translate: 0 -50%;
    }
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
