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
  // at 0.96, Julia's white nav and bright tiles ghosted through behind the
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
  import { darkDismiss } from "$lib/utils/darkDismiss";

  interface PhotoViewerProps {
    photos: ViewerPhoto[];
    open: boolean;
    /** The photo on show, 0-based. Bindable, so the caller opens on a photo. */
    index?: number;
    /** The dialog's accessible name. */
    label?: string;
    /** Where focus goes when the viewer closes, given the photo then on
     *  show: the gallery passes that photo's tile, so a visitor who paged
     *  on keeps their place (reddoorla/julia-johnson#11). Without it, or if
     *  it returns nothing, the native <dialog> restore puts focus back on
     *  whatever opened the viewer. */
    focusOnClose?: (index: number) => HTMLElement | null | undefined;
  }

  let {
    photos,
    open = $bindable(false),
    index = $bindable(0),
    label = "Photo viewer",
    focusOnClose,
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
    const unlock = lockScroll();
    // Paints the root's scrollbar gutter the viewer's black (see the styles).
    const root = document.documentElement;
    root.dataset.photoViewer = "";
    return () => {
      delete root.dataset.photoViewer;
      unlock();
    };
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
    if (!many) return;
    index = (index + by + photos.length) % photos.length;
    // Read to a caption's end on a short screen, the dialog stayed scrolled
    // there and the next photo was above the screen (#131).
    if (dialogEl) dialogEl.scrollTop = 0;
  };

  // On a short screen with a caption the dialog scrolls, and its controls are
  // fixed to the screen (see the styles). A scroll key pressed on a fixed
  // control goes to the page behind, which is locked, never to the dialog,
  // so a keyboard visitor could not reach the caption: the keys a browser
  // would scroll with are passed on to the dialog here. Not a scroll of the
  // page (`instantNavScroll`'s business): the dialog's own.
  const SCROLL_KEYS: Record<string, (d: HTMLElement) => number> = {
    ArrowDown: () => 40,
    ArrowUp: () => -40,
    PageDown: (d) => d.clientHeight * 0.875,
    PageUp: (d) => -d.clientHeight * 0.875,
    End: (d) => d.scrollHeight,
    Home: (d) => -d.scrollHeight,
  };
  /** The scroll a key press asks for: Ctrl+Home and Ctrl+End, and a Mac's
   *  Cmd+↑ and Cmd+↓, go to the ends, as they do in a page (#134). Any other
   *  modified key is the browser's own. */
  function scrollKey(e: KeyboardEvent): string {
    if (e.shiftKey || e.altKey) return "";
    if (e.ctrlKey && e.metaKey) return "";
    if (e.ctrlKey) return e.key === "Home" || e.key === "End" ? e.key : "";
    if (e.metaKey) return { ArrowUp: "Home", ArrowDown: "End" }[e.key] ?? "";
    return e.key;
  }
  function scrollFromControl(e: KeyboardEvent): boolean {
    const d = dialogEl;
    const by = SCROLL_KEYS[scrollKey(e)];
    if (!d || !by) return false;
    if (!(e.target instanceof HTMLButtonElement) || !d.contains(e.target)) return false;
    if (d.scrollHeight <= d.clientHeight) return false;
    e.preventDefault();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    d.scrollBy({ top: by(d), behavior: still ? "instant" : "smooth" });
    return true;
  }

  function onkeydown(e: KeyboardEvent) {
    if (!open || scrollFromControl(e) || !many) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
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
  const { onpointerdown, onpointerup, onclick } = darkDismiss(() => (open = false));

  // The `close` event comes after the native restore has put focus back on
  // the opener, so the photo on show's tile can take it from there, on every
  // close path (✕, Escape, the dark).
  function onclose() {
    open = false;
    focusOnClose?.(index)?.focus();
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
  {onclose}
  {onclick}
  {onpointerdown}
  {onpointerup}
  aria-label={label}
  aria-describedby={statusId}
  tabindex="-1"
  data-dismiss
  data-theme="night"
  class="photo-viewer z-[100] m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black p-0 text-white backdrop:bg-transparent"
>
  <!-- Rendered only while open: an <img> inside a closed <dialog> still
       downloads, and at srcset's 2880w that was a large file on every load. -->
  {#if open && photo}
    <div
      class="viewer-body grid h-full grid-rows-[auto_minmax(0,1fr)]"
      class:has-caption={!!photo.caption}
    >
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
        <!-- The transparent border is the ✕'s edge in forced colours, where
             the round hover fill is dropped and the glyph alone stood on the
             ground (reddoorla/julia-johnson#11): the forced palette paints
             it, as it does the arrows' rims. -->
        <button
          type="button"
          class="viewer-close flex size-11 cursor-pointer items-center justify-center rounded-full border border-transparent transition-colors hover:bg-white/15"
          aria-label="Close"
          onclick={() => (open = false)}
        >
          <X size={22} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <!-- The photo keeps half the room at least, and a caption too long for
           the rest scrolls: at 320×568 with a 24px default, 240 characters
           left the photo 46px tall (#132). -->
      <figure
        class="viewer-figure grid min-h-0 grid-rows-[minmax(50%,1fr)_auto]"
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
            class="viewer-caption min-h-[3.75rem] px-5 pt-3 pb-4 text-center text-sm text-ink-muted md:min-h-11 md:px-8"
            data-dismiss
          >
            {#if many}<span class="caption-clear float-left md:hidden" aria-hidden="true"
              ></span><span class="caption-clear float-right md:hidden" aria-hidden="true"
              ></span>{/if}{photo.caption}
          </figcaption>
        {:else}
          <div class="viewer-spacer min-h-[3.75rem] md:min-h-11" data-dismiss></div>
        {/if}
      </figure>
    </div>
  {/if}
</dialog>

<style>
  /* The gutter the root keeps for its scrollbar (`scrollbar-gutter:
     stable`, app.css) stays beside the viewer on classic-scrollbar desktops:
     the viewer was 1265px wide at 1280, its controls 7.5px off centre, and
     the gutter showed the page's ground, a white strip in Day
     (reddoorla/julia-johnson#13). The top layer is clipped to the viewport,
     so the dialog cannot be sized past the gutter (tried: it measured 1280
     wide and still painted 1265), and releasing the gutter moves the page
     behind (round 5 of #10). So the gutter is painted the viewer's black
     while it is open, as the first-visit intro paints it, fading in with
     the viewer; and the viewer's content is padded by the gutter's width on
     the other side, which the scroll lock publishes, so the photo and its
     controls sit centred on the screen. */
  .photo-viewer {
    padding-inline-start: var(--scroll-lock-gutter, 0px);
    /* Where a caption makes it scroll, a thin bar in the theme's grey, not
       the browser's own (the operator's rule of 2026-12-08, #129). */
    scrollbar-width: thin;
    scrollbar-color: var(--color-ink-muted) transparent;
  }
  :global(html[data-photo-viewer]) {
    background-color: var(--color-black);
  }
  @media (prefers-reduced-motion: no-preference) {
    :global(html[data-photo-viewer]) {
      transition: background-color 300ms ease-out;
    }
  }
  /* Below md a caption's first two lines clear the arrows in the row under
     the photo, and the rest of it takes the full width: padded clear of
     the arrows all the way down, a 240-character caption at 320 ran 177px
     wide and 228px tall, and shrank the photo from 289×434 to 187×280
     (reddoorla/julia-johnson#11). */
  .caption-clear {
    width: 2.75rem;
    height: 2.5rem;
  }
  /* Slideshow's round bordered chevrons, at 44px rather than its 24px, on a
     60% black disc so the glyph reads over a white photo as well as the
     dark ground (over white the disc is 4.41:1 and the glyph on it 4.41:1,
     where the 60% white rim alone would not show). Below md they sit in the
     row under the photo, either side of any caption, so they cover none of
     it; from md, and on any short screen, they sit over its sides. Hover
     fills with white and turns the glyph black (16.7:1). */
  .viewer-arrow {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 9999px;
    border: 1px solid color-mix(in srgb, var(--color-white) 60%, transparent);
    background: color-mix(in srgb, var(--color-black) 60%, transparent);
    color: var(--color-white);
    cursor: pointer;
    transition:
      background-color 200ms,
      color 200ms,
      border-color 200ms;
  }
  .viewer-arrow:hover {
    background: var(--color-white);
    border-color: var(--color-white);
    color: var(--color-black);
  }
  /* A short screen (a landscape phone, or 400% zoom: 1280×800 is 320×200)
     cannot stack a bar, the photo, the arrows and a caption: the photo
     shrank to 35×52px (round 1), then a full-height photo pushed Next and
     the photo's foot below the fold (rounds 2 and 3). There the photo takes
     the whole screen, the bar lies over its top and the arrows over its
     sides, so on open every control and the whole photo are in view; only
     a caption, if there is one, scrolls below.
     Round 4: the bar is pinned and lets a tap or a swipe through to the
     photo under it (only its counter and ✕ take the pointer), with no empty
     spacer to scroll into, and the arrows are moved up once (the md utility
     already sets `translate`, so a `transform` here moved them twice).
     Since reddoorla/julia-johnson#12 and #14 the bar's band is gone and
     every control is fixed to the screen: the ✕ on a disc like the arrows'
     (the counter already had its chip), so only the controls dim the photo,
     not a 70% band across its top 60px (30% of it at 320×200). And the
     arrows stay put while a caption scrolls: a scroll that carried them
     away had to be undone by the focus scroll when one was focused, and in
     Chromium a running keyboard scroll could override that, leaving
     Previous under the band (rounds 6 to 8 of #10 tried, and removed,
     three ways of revealing it after the fact). With a caption, the photo
     leaves the caption's first line in view, so the screen says there is
     more below (#11).
     In px, not rem: a rem here is the reader's default size, so at 24px
     `30rem` was 720px and an ordinary phone took this layout, its caption
     89px wide (#132). Zoom shrinks the screen's own px, so it still counts. */
  @media (max-height: 480px) {
    .viewer-body,
    .viewer-figure {
      display: block;
      height: auto;
    }
    .viewer-body {
      position: relative;
    }
    .viewer-bar {
      position: absolute;
      inset: 0 0 auto;
      z-index: 1;
      pointer-events: none;
    }
    .viewer-bar > :global(*) {
      pointer-events: auto;
    }
    /* An opaque chip, so the counter's ground is known whatever the photo
       under the band (axe left it unmeasured over a photo at 320×200). */
    .viewer-count {
      padding: 0.125rem 0.5rem;
      border-radius: 9999px;
      background: var(--color-black);
    }
    .viewer-spacer {
      display: none;
    }
    .viewer-stage {
      height: 100dvh;
    }
    .has-caption .viewer-stage {
      height: calc(100dvh - 2rem);
    }
    .viewer-arrow {
      top: 50%;
      translate: 0 -50%;
    }
    /* With no caption nothing scrolls, and the controls are placed in the
       viewer as on a tall screen. With one the dialog scrolls, and they are
       fixed to the screen, kept inside the viewer's content by the
       published gutter: its padding at the left, and at the right the
       dialog's own scrollbar, no wider than the root's where scrollbars are
       classic (it is the thin one: 10px to 15px in Chromium). Round 6 of #10
       found Next 3px inside it there, the right of its focus ring cut off. */
    .has-caption .viewer-bar,
    .has-caption .viewer-arrow {
      position: fixed;
    }
    .has-caption .viewer-bar {
      inset-inline: var(--scroll-lock-gutter, 0px);
    }
    .has-caption .viewer-arrow {
      margin-inline: var(--scroll-lock-gutter, 0px);
    }
    .viewer-close {
      border-color: color-mix(in srgb, var(--color-white) 60%, transparent);
      background: color-mix(in srgb, var(--color-black) 60%, transparent);
    }
    .viewer-close:hover {
      background: var(--color-white);
      border-color: var(--color-white);
      color: var(--color-black);
    }
    /* Clear of the arrows, which stay over the caption as it scrolls. */
    .viewer-caption {
      padding-inline: 4.5rem;
    }
    .caption-clear {
      display: none;
    }
  }
  /* VideoCard's two-tone ring: white outline inside a black halo, visible
     on any photo the control sits over. */
  .photo-viewer :global(:focus-visible) {
    outline: 2px solid var(--color-white);
    outline-offset: 2px;
    box-shadow: 0 0 0 6px var(--color-black);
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
