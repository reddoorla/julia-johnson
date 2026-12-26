<script lang="ts">
  // The first visit to the home page opens on the JJ mark, then
  // on her reel in a lightbox: the reel's first frame and one Play button outside
  // the frame. Play plays it in place, with sound, and becomes Pause; the video
  // has no native controls. A click outside, Escape or the ✕ fades back to the
  // site as it is (the home page is unchanged under it, the reel in its frame).
  //
  // Who sees it is decided before the first paint, in <head>
  // (src/lib/intro/first-visit-script.js): the home page as the first page, in a
  // browser that has not seen it. The cover below is server-rendered and shown by
  // CSS only for `html[data-intro]`. Without JavaScript the attribute is never
  // set, so the site shows as it is. Reduced motion: the mark still, no movement,
  // then the lightbox, which also opens and closes without a fade.
  //
  // The lightbox is a native <dialog> like PhotoViewer: showModal() makes the
  // page behind inert and gives Escape; the scroll lock is the shared one
  // ($lib/utils/scrollLock); a press and a release on the dark close it.
  import type { ImageField } from "@prismicio/client";
  import X from "@lucide/svelte/icons/x";
  import Play from "@lucide/svelte/icons/play";
  import Pause from "@lucide/svelte/icons/pause";
  import { onMount, tick } from "svelte";
  import { imgix } from "$lib/utils/image";
  import { lockScroll } from "$lib/utils/scrollLock";
  import { prefersReducedMotion } from "$lib/transitions";
  import { darkDismiss } from "$lib/utils/darkDismiss";
  import { INTRO_ATTR, INTRO_SEEN_KEY, INTRO_STATE } from "$lib/intro/first-visit-script.js";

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
  /** The mark's own fade and rise. */
  const MARK_IN_MS = 800;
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
  /** The lightbox's fade-in has ended, it has closed, or, failing both, a little
   *  after the fade should have ended. */
  const fadedIn = (el: HTMLElement | undefined) =>
    new Promise<void>((done) => {
      if (!el) return done();
      const finish = () => {
        clearTimeout(fallback);
        el.removeEventListener("animationend", onEnd);
        el.removeEventListener("close", finish);
        done();
      };
      // Its own fade only: an animationend bubbling up from inside is not it.
      const onEnd = (e: AnimationEvent) => e.target === el && finish();
      const fallback = setTimeout(finish, FADE_MS + 250);
      el.addEventListener("animationend", onEnd);
      el.addEventListener("close", finish);
    });

  onMount(() => {
    // Only a page the head script marked; the empty value is its own, and
    // a cover it has already lifted (the app took too long) stays lifted.
    if (root().getAttribute(INTRO_ATTR) !== INTRO_STATE.marked) return;
    root().setAttribute(INTRO_ATTR, INTRO_STATE.mark);
    // One duration for the lightbox's fade and the canvas's, from the constant.
    root().style.setProperty("--intro-fade", `${FADE_MS}ms`);
    try {
      localStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {
      // Storage refused the write (a full quota): the intro may show again.
      // Storage blocked outright never gets here: the head script's read
      // throws first, and no intro starts.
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
      // Closed during the fade-in (a second Escape cannot be held back): it
      // has already cleared the attribute, so leave it cleared (round 1).
      // The dialog's own state too: an instant close lifts the state itself,
      // before the close event clears `open` (#67).
      if (cancelled || !open || closing || !dialogEl?.open) return;
      root().setAttribute(INTRO_ATTR, INTRO_STATE.reel);
    })();
    return () => {
      cancelled = true;
      root().removeAttribute(INTRO_ATTR);
      root().style.removeProperty("--intro-fade");
    };
  });

  $effect(() => {
    if (!open) return;
    return lockScroll();
  });

  async function dismiss() {
    if (!open || closing) return;
    videoEl?.pause();
    // Fade out only from the reel at rest. Still fading in, the cover is the
    // ground under it, so close at once, as under reduced motion: fading out
    // from there dropped the lightbox in one frame and, the cover gone, showed
    // the page beside a dark gutter (round 6).
    const fade = !prefersReducedMotion() && root().getAttribute(INTRO_ATTR) === INTRO_STATE.reel;
    if (fade) {
      closing = true;
      // The canvas fades to the page's ground with the lightbox (round 5).
      root().setAttribute(INTRO_ATTR, INTRO_STATE.closing);
      await wait(FADE_MS);
      // A second Escape closed it during the fade, and the visitor may have
      // moved on since: nothing left to do here (round 6). The dialog's own
      // state, not `open`, which waits for the close event (round 7).
      if (!dialogEl?.open) return;
    }
    closeNow();
  }

  /** Closes the lightbox in this task and gives the page back at once. The
   *  intro's state comes off <html> here, not only in onclose a task later:
   *  in the `mark` state (still fading in) the page under the cover is
   *  `visibility: hidden`, so a Tab sent right after an instant close found
   *  nothing focusable and was lost, focus staying on <body>
   *  (julia-johnson#67: 9 of 20 runs during the fade-in on the production
   *  build, and 1 of 20 under reduced motion). onclose repeats the clean-up;
   *  it is idempotent. */
  function closeNow() {
    videoEl?.pause();
    dialogEl?.close();
    root().removeAttribute(INTRO_ATTR);
    root().style.removeProperty("--intro-fade");
    focusTop();
  }

  /** Back to the top of the page, as a page load leaves it: the dialog gave
   *  focus back to <body>, and Chrome then started the next Tab where the
   *  dialog had been, at the end of <main>, so it reached the footer first
   *  (round 1). The same reset SvelteKit does on a navigation. Done in the
   *  same task as the close itself, because the close event comes a task
   *  later: a Tab in between started from the old place (rounds 4 and 5),
   *  or, reset only in onclose, had its focus taken back (round 6). First
   *  in dismiss() straight after close(), and in oncancel's `!e.cancelable`
   *  branch, for the second Escape the browser would close on its own, after
   *  closing it there first (round 7); onclose is the backstop, and only when
   *  focus is lost. Never while the dialog is modal: the page is inert then,
   *  and focus() does nothing. */
  function focusTop() {
    const body = document.body;
    body.tabIndex = -1;
    body.focus({ preventScroll: true });
    body.removeAttribute("tabindex");
  }

  function onclose() {
    videoEl?.pause();
    // Only when focus is lost: a visitor who has already tabbed on keeps
    // their place (round 6).
    const at = document.activeElement;
    if (!at || at === document.body || dialogEl?.contains(at)) focusTop();
    open = false;
    closing = false;
    root().removeAttribute(INTRO_ATTR);
    root().style.removeProperty("--intro-fade");
  }

  // Escape: fade like every other way out, rather than the dialog's instant
  // close. Chrome lets a page hold back only one Escape per user activation,
  // so a second one quickly after closes the lightbox at once.
  function oncancel(e: Event) {
    if (!e.cancelable) {
      // The browser would close it now, its close event a task later. Close
      // it here first and then move focus: while the dialog is modal the
      // page is inert, so focus() did nothing, and a Tab before the close
      // event reached the footer (round 7). The browser's own close then
      // finds it closed already.
      closeNow();
      return;
    }
    e.preventDefault();
    void dismiss();
  }

  function toggle() {
    const v = videoEl;
    if (!v) return;
    if (v.paused || v.ended) void v.play().catch(() => (playing = false));
    else v.pause();
  }

  // The dark closes it: press and release both on it (PhotoViewer's rule).
  const { onpointerdown, onpointerup, onclick } = darkDismiss(() => void dismiss());
</script>

<!-- The cover: the page's own Night ground and the JJ mark, over everything
     (nav included) until the lightbox has faded in over it. Decorative: the
     mark repeats the nav's wordmark, and the lightbox is what is announced.
     The mark is text in the display face (type-mark), as the footer's is. -->
<div
  class="intro-cover"
  aria-hidden="true"
  data-intro-cover
  data-theme="night"
  style:--intro-mark-in="{MARK_IN_MS}ms"
>
  <span class="intro-mark type-mark" data-jj-mark>JJ</span>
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
    data-theme="night"
    tabindex="-1"
    data-dismiss
    {onclose}
    {oncancel}
    {onclick}
    {onpointerdown}
    {onpointerup}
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

  /* The canvas under the intro is her Night too. In Day the page's ground is
     white, and with classic scrollbars the root's reserved gutter
     (scrollbar-gutter: stable) showed it as a 15px white stripe beside the
     dark cover and lightbox (reddoorla/julia-johnson#51 review, round 4). Set
     by the head script's attribute, so it holds from the first paint. */
  :global(html[data-intro]) {
    background-color: var(--color-black);
    color-scheme: dark;
  }

  /* Fading out, the canvas goes to the page's own ground in step with the
     lightbox: held dark to the end, Day's white page appeared beside a dark
     15px gutter for the whole fade, then snapped (round 5). The transition is
     on this state alone, the one change it is for: a transition runs on the
     style it changes to, so entering closing fades and leaving it is
     instant. */
  :global(html[data-intro="closing"]) {
    background-color: var(--color-ground);
    color-scheme: normal;
    transition: background-color var(--intro-fade) ease-in;
  }

  /* Reduced motion: the canvas changes in the frame it is told to. The
     site's reduced-motion rule (app.css, in a cascade layer) turns every
     element's 0s transition into a 0.01ms one, on every property, and even
     that held the dark canvas one frame beside the white page after a close
     (round 6). Its duration is `!important` in a layer, which no unlayered
     rule can outweigh, so this names no property to transition instead. On
     <html> with no intro state too: that frame is the one after the state
     goes. */
  @media (prefers-reduced-motion: reduce) {
    :global(html) {
      transition-property: none;
    }
    /* The page under the cover comes back in the frame it is told to, too.
       With that 0.01ms on every element, an inherited value changes one level
       of the tree per frame: the skip link stayed `visibility: hidden` for
       several frames after the lightbox opened, and a Tab sent then, straight
       after an Escape, found nothing to focus and was lost (#67). */
    :global(html[data-intro] *) {
      transition-property: none;
    }
  }

  /* While the cover is up, from the first paint, the page under it is hidden
     from Tab and from screen readers. Round 1 found it live (Tab reached the
     skip link, drawn over the cover, and the nav's hidden links; a screen
     reader read the hidden page); an inert set on mount then left it live
     until the bundle ran, up to the 6s failsafe (round 2). Visibility holds
     from the first paint. The cover and the lightbox turn it back on for
     themselves, and the modal dialog takes over from there. */
  :global(html[data-intro=""] body > div),
  :global(html[data-intro="mark"] body > div) {
    visibility: hidden;
  }

  .intro-cover,
  .intro-lightbox {
    visibility: visible;
  }

  /* Once the lightbox is in, the cover goes, so closing the lightbox fades
     straight to the site. */
  :global(html[data-intro="reel"]) .intro-cover,
  :global(html[data-intro="closing"]) .intro-cover {
    display: none;
  }

  /* As wide as the old monogram image was (clamp(5.5rem, 24vw, 9rem)): "JJ"
     is 1.084em wide in ink in Inter Tight 900 (2220 of 2048 units, as
     jj-icons.py in static/fonts/README.md prints it). Block, so the rise's
     transform applies. */
  .intro-mark {
    display: block;
    /* "JJ Mark" is the display face's file with font-display: block (app.css). */
    font-family: "JJ Mark", var(--font-display);
    font-size: calc(clamp(5.5rem, 24vw, 9rem) / 1.084);
    color: var(--color-ink);
    animation: intro-mark-in var(--intro-mark-in) cubic-bezier(0.2, 0.7, 0.2, 1) 100ms both;
  }

  /* Drawn only once its face has loaded: the head script sets
     html[data-mark-font] (MARK_FONT_ATTR, first-visit-script.js) when it has.
     With the face blocked or missing, the cover keeps its ground and no "JJ"
     in a fallback font (#82 review, round 2). */
  :global(html:not([data-mark-font])) .intro-mark {
    visibility: hidden;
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
    animation: intro-fade-in var(--intro-fade) ease-out;
  }

  .intro-lightbox {
    transition: opacity var(--intro-fade) ease-in;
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
