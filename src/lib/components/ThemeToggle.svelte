<script lang="ts">
  import Moon from "@lucide/svelte/icons/moon";
  import Sun from "@lucide/svelte/icons/sun";
  import { onMount } from "svelte";
  import { setTheme, syncTheme, themeState } from "$lib/theme.svelte";

  interface Props {
    /** `icon` is the nav bar's switch, a moon and a sun at its ends; `text`
     *  is the phone menu's labelled row with the same switch. Both are one
     *  toggle button named "Light theme". */
    variant?: "icon" | "text";
    class?: string;
  }

  let { variant = "icon", class: passedClasses = "" }: Props = $props();

  // The state lives in $lib/theme.svelte.ts, shared by every toggle. The
  // server cannot know the visitor's choice, so it renders Night; the head
  // script in app.html puts Day on <html> and on these buttons' aria-pressed
  // before hydration, and syncTheme reads it once mounted. The switch's knob
  // does not wait for any of that: CSS places it from <html>'s attribute, so
  // a Day page never shows Night's first.
  onMount(syncTheme);

  // The bar's moon and sun are the switch's end labels, and each fills its
  // end of the 44px button, top to bottom, out to the edge and in to the
  // track. A press there shows that end's theme; anywhere else it toggles. The
  // browser's own hit test decides, so nothing here reads a position (#63:
  // round 1, a press on the moon to make sure of Night turned Day on; rounds 2
  // to 4, judging by position missed presses just off the glyph, misread a
  // zoomed track's edges, and sent Firefox's assistive-tech activation, a
  // click aimed at the button's centre, to Day every time). Keyboard and
  // assistive-tech activation lands on the button itself, so it toggles.
  //
  // A press that starts on an end and is released a few px onto the track is
  // clicked on the button, not the end, so the end it started on is kept from
  // pointerdown and wins (#63, round 5: a slip from the moon onto the track
  // turned Day on). It is cleared once the press is over, so a later click on
  // the button itself (assistive tech, the keyboard) still toggles. A press
  // that starts on the track has no end, so it toggles wherever it ends.
  const endOf = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLElement>("[data-theme-end]") : null;
  let pressedEnd: HTMLElement | null = null;
  const press = (event: PointerEvent) => {
    pressedEnd = endOf(event.target);
    // The click follows pointerup in the same task, so clear on the next one.
    const done = new AbortController();
    const release = () => {
      done.abort();
      setTimeout(() => (pressedEnd = null));
    };
    const options = { capture: true, signal: done.signal };
    addEventListener("pointerup", release, options);
    addEventListener("pointercancel", release, options);
  };
  const toggle = (event: MouseEvent) => {
    const end = endOf(event.target) ?? (event.detail > 0 ? pressedEnd : null);
    pressedEnd = null;
    if (end) setTheme(end.dataset.themeEnd === "day" ? "day" : "night");
    else setTheme(themeState.day ? "night" : "day");
  };

  // The bar's ends stretch to the button's height; the menu row centres.
  const layout = $derived(variant === "icon" ? "items-stretch" : "items-center gap-3");
</script>

<!-- A toggle button with a fixed name: a screen reader reads "Light theme,
     toggle button, not pressed", then "pressed" once it is on. The name never
     changes with the state, so the state is what is announced. Hidden without
     script by app.html's <noscript> style, since it cannot work there. -->
<button
  type="button"
  data-theme-toggle
  aria-pressed={themeState.day}
  aria-label={variant === "icon" ? "Light theme" : undefined}
  onpointerdown={press}
  onclick={toggle}
  class="theme-toggle inline-flex min-h-11 min-w-11 cursor-pointer justify-center {layout} {passedClasses}"
>
  {#if variant === "icon"}
    <!-- The bar's switch (the operator, 2026-12-02: "make it a switch rather
         than just as sun/moon"): the menu row's switch, between a moon for
         Night and a sun for Day, so the knob points at the theme it shows. -->
    <span
      class="inline-flex items-center pr-1.5 pl-2"
      data-theme-end="night"
      data-testid="theme-night"
      aria-hidden="true"
    >
      <Moon size={16} />
    </span>
    <span class="switch self-center" data-testid="theme-switch" aria-hidden="true">
      <span></span>
    </span>
    <span
      class="inline-flex items-center pr-2 pl-1.5"
      data-theme-end="day"
      data-testid="theme-day"
      aria-hidden="true"
    >
      <Sun size={16} />
    </span>
  {:else}
    <!-- The menu's row says what it is and shows its state: the sun beside
         its label, and a switch that is on in Day. -->
    <Sun size={20} aria-hidden="true" />
    <span>Light theme</span>
    <span class="switch" data-testid="theme-switch" aria-hidden="true"><span></span></span>
  {/if}
</button>

<style>
  /* A 36×20 track in the text colour's outline; its knob sits left and
     hollow on Night, right and filled on Day. The track's border is the
     current text colour, so it reads at the text's contrast (1.4.11). */
  .switch {
    position: relative;
    display: inline-block;
    width: 2.25rem;
    height: 1.25rem;
    border: 2px solid currentColor;
    border-radius: 9999px;
  }
  .switch > span {
    position: absolute;
    top: 50%;
    left: 0.125rem;
    translate: 0 -50%;
    width: 0.75rem;
    height: 0.75rem;
    border: 2px solid currentColor;
    border-radius: 9999px;
  }
  :global([data-theme="day"]) .switch > span {
    left: auto;
    right: 0.125rem;
    background: currentColor;
  }
  /* Forced colours repaint a currentColor background to the canvas, so the
     on knob would look hollow; draw it in the text colour (#45, round 2). Its
     ring too, or it keeps the author's ink and vanishes on a dark canvas
     (#63, round 1). */
  @media (forced-colors: active) {
    :global([data-theme="day"]) .switch > span {
      forced-color-adjust: none;
      border-color: CanvasText;
      background: CanvasText;
    }
  }
</style>
