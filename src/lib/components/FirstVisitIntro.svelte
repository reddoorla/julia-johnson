<!--
  FirstVisitIntro — the first visit to the home page opens on the JJ mark, then
  on her reel in a lightbox: the reel's first frame and one Play button outside
  the frame. Play plays it in place, with sound, and becomes Pause; the video
  has no native controls. A click outside, Escape or the ✕ fades back to the
  site as it is (the home page is unchanged under it, the reel in its frame).

  Who sees it is decided before the first paint, in <head>
  (src/lib/intro/first-visit-script.js): the home page as the first page, in a
  browser that has not seen it. The cover below is server-rendered and shown by
  CSS only for `html[data-intro]`. Without JavaScript the attribute is never
  set, so the site shows as it is. Reduced motion: the mark still, no movement,
  then the lightbox, which also opens and closes without a fade.

  The lightbox is a native <dialog> like PhotoViewer: showModal() makes the
  page behind inert and gives Escape; the scroll lock is the shared one
  ($lib/utils/scrollLock); a press and a release on the dark close it.
-->
<script lang="ts">
  import type { ImageField } from "@prismicio/client";
  import X from "@lucide/svelte/icons/x";
  import Play from "@lucide/svelte/icons/play";
  import Pause from "@lucide/svelte/icons/pause";
  import { onMount, tick } from "svelte";
  import { imgix } from "$lib/utils/image";
  import { lockScroll } from "$lib/utils/scrollLock";
  import { prefersReducedMotion } from "$lib/transitions";
  import { INTRO_SEEN_KEY } from "$lib/intro/first-visit-script.js";

  interface Props {
    /** The reel's playable URL. */
    src: string;
    /** Names the reel, and the lightbox. */
    title: string;
    poster?: ImageField | null;
    captions?: string | null;
  }

  let { src, title, poster, captions }: Props = $props();

  /** How long the mark shows, counted from the page's start, before the reel. */
  const MARK_MS = 1500;
  /** The lightbox's fade in and out (none under reduced motion). */
  const FADE_MS = 450;

  const posterUrl = $derived(poster?.url ? imgix(poster.url, { w: 1600 }) : undefined);

  let dialogEl: HTMLDialogElement | undefined = $state();
  let videoEl: HTMLVideoElement | undefined = $state();
  let open = $state(false);
  let closing = $state(false);
  let playing = $state(false);
  let reduced = $state(false);

  const root = () => document.documentElement;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** The lightbox's fade-in has ended, or, failing an animationend, a little after it should have. */
  const fadedIn = (el: HTMLElement | undefined) =>
    new Promise<void>((done) => {
      if (!el) return done();
      const finish = () => {
        clearTimeout(fallback);
        el.removeEventListener("animationend", onEnd);
        done();
      };
      // Its own fade only: an animationend bubbling up from inside is not it.
      const onEnd = (e: AnimationEvent) => e.target === el && finish();
      const fallback = setTimeout(finish, FADE_MS + 250);
      el.addEventListener("animationend", onEnd);
    });

  onMount(() => {
    // Only a page the head script marked; the empty value is its own, and
    // a cover it has already lifted (the app took too long) stays lifted.
    if (root().getAttribute("data-intro") !== "") return;
    root().setAttribute("data-intro", "mark");
    try {
      localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Site data blocked: the intro shows this once and may show again.
    }
    reduced = prefersReducedMotion();
    let cancelled = false;
    void (async () => {
      await wait(Math.max(300, MARK_MS - performance.now()));
      if (cancelled) return;
      open = true;
      await tick();
      dialogEl?.showModal();
      // The cover stays under the lightbox until its fade-in has ended, so the
      // site never shows between the mark and the reel. On the animation's
      // own end, not a timer of the same length: a timer fired a frame early
      // (one frame of the site through a 99.75% lightbox, at 1280×720).
      if (!reduced) await fadedIn(dialogEl);
      if (cancelled) return;
      root().setAttribute("data-intro", "reel");
    })();
    return () => {
      cancelled = true;
      root().removeAttribute("data-intro");
    };
  });

  $effect(() => {
    if (!open) return;
    return lockScroll();
  });

  async function dismiss() {
    if (!open || closing) return;
    videoEl?.pause();
    if (!prefersReducedMotion()) {
      closing = true;
      await wait(FADE_MS);
    }
    dialogEl?.close();
  }

  function onclose() {
    videoEl?.pause();
    open = false;
    closing = false;
    root().removeAttribute("data-intro");
  }

  // Escape: fade like every other way out, rather than the dialog's instant close.
  function oncancel(e: Event) {
    e.preventDefault();
    void dismiss();
  }

  function toggle() {
    const v = videoEl;
    if (!v) return;
    if (v.paused || v.ended) void v.play().catch(() => (playing = false));
    else v.pause();
  }

  // Both the press and the release must land on the dark, as in PhotoViewer:
  // a slip off the video's or the button's edge must not close the lightbox.
  const onDark = (t: EventTarget | null) =>
    t instanceof HTMLElement && t.hasAttribute("data-dismiss");
  let pressedOnDark = false;
  function onpointerdown(e: PointerEvent) {
    pressedOnDark = onDark(e.target);
  }
  function onclick(e: MouseEvent) {
    if (pressedOnDark && onDark(e.target)) void dismiss();
    pressedOnDark = false;
  }
</script>

<!-- The cover: the page's own Night ground and the JJ mark, over everything
     (nav included) until the lightbox has faded in over it. Decorative: the
     mark repeats the nav's wordmark, and the lightbox is what is announced. -->
<div class="intro-cover" aria-hidden="true" data-intro-cover>
  <img class="intro-mark" src="/brand/monogram-display-on-dark.svg" alt="" />
</div>

{#if open}
  <!-- z-[100]: no effect on screen (a modal dialog is in the top layer); it
       is for axe, which has no top layer (see PhotoViewer). -->
  <dialog
    bind:this={dialogEl}
    class="intro-lightbox z-[100] m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black p-0 text-white backdrop:bg-transparent"
    class:intro-lightbox--still={reduced}
    class:intro-lightbox--closing={closing}
    aria-label={title}
    tabindex="-1"
    data-dismiss
    {onclose}
    {oncancel}
    {onclick}
    {onpointerdown}
  >
    <div
      class="flex h-full flex-col items-center justify-center gap-5 px-5 pt-16 pb-8 md:gap-6"
      data-dismiss
    >
      <button
        type="button"
        class="absolute top-3 right-3 flex size-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/15 md:top-5 md:right-5"
        aria-label="Close"
        onclick={() => void dismiss()}
      >
        <X size={22} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <!-- Just the reel's first frame: its poster, with no frame and no
           controls. Without a poster the browser shows its first frame. -->
      <!-- svelte-ignore a11y_media_has_caption -->
      <video
        bind:this={videoEl}
        class="intro-video block aspect-video bg-black object-contain"
        {src}
        poster={posterUrl}
        preload={posterUrl ? "none" : "metadata"}
        playsinline
        crossorigin="anonymous"
        aria-label={title}
        onplay={() => (playing = true)}
        onpause={() => (playing = false)}
        onended={() => (playing = false)}
      >
        {#if captions}
          <track kind="captions" src={captions} srclang="en" label="English" default />
        {/if}
      </video>
      <!-- svelte-ignore a11y_autofocus -->
      <button
        type="button"
        class="intro-play flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/70 px-6 text-base transition-colors hover:bg-white/15"
        autofocus
        onclick={toggle}
      >
        {#if playing}
          <Pause size={16} strokeWidth={1.5} aria-hidden="true" />Pause
        {:else}
          <Play size={16} strokeWidth={1.5} aria-hidden="true" />Play
        {/if}
      </button>
    </div>
  </dialog>
{/if}

<style>
  .intro-cover {
    display: none;
    position: fixed;
    inset: 0;
    z-index: 90;
    align-items: center;
    justify-content: center;
    background: var(--color-black);
  }

  :global(html[data-intro]) .intro-cover {
    display: flex;
  }

  /* Once the lightbox is in, the cover goes, so closing the lightbox fades
     straight to the site. */
  :global(html[data-intro="reel"]) .intro-cover {
    display: none;
  }

  .intro-mark {
    width: clamp(5.5rem, 24vw, 9rem);
    height: auto;
    animation: intro-mark-in 800ms cubic-bezier(0.2, 0.7, 0.2, 1) 100ms both;
  }

  @keyframes intro-mark-in {
    from {
      opacity: 0;
      transform: translateY(0.5rem);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  /* The video fills what the window leaves around the ✕ and the button, at
     16:9, never past 64rem. */
  .intro-video {
    width: min(100%, 64rem, calc((100dvh - 11rem) * 16 / 9));
  }

  .intro-lightbox[open] {
    animation: intro-fade-in 450ms ease-out;
  }

  .intro-lightbox {
    transition: opacity 450ms ease-in;
  }

  .intro-lightbox--closing {
    opacity: 0;
  }

  @keyframes intro-fade-in {
    from {
      opacity: 0;
    }
  }

  /* Reduced motion: the mark still, and the lightbox without a fade. */
  @media (prefers-reduced-motion: reduce) {
    .intro-mark {
      animation: none;
    }
  }

  .intro-lightbox--still,
  .intro-lightbox--still[open] {
    animation: none;
    transition: none;
  }
</style>
