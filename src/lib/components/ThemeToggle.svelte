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

  // The bar's switch sits between two small glyphs, so it packs tighter.
  const spacing = $derived(variant === "icon" ? "gap-1.5 px-2" : "gap-3");

  let track: HTMLElement | undefined = $state();

  // The bar's moon and sun are the switch's end labels, so a pointer press
  // beside the track shows that side's theme, anywhere in that part of the
  // 44px button, not only on the 16px glyph (#63, rounds 1 and 2: a press on
  // or just beside the moon to make sure of Night turned Day on). A press on
  // the track toggles; whether it landed there is the browser's own hit test,
  // because a whole-pixel clientX against a zoomed track's fractional edges
  // misjudged a press at the edge (round 3). Keyboard and assistive-tech
  // activation has no pointer position (`detail` 0), so it toggles.
  const toggle = (event: MouseEvent) => {
    const onTrack = !track || track.contains(event.target as Node);
    if (event.detail > 0 && !onTrack) {
      const { left, width } = track!.getBoundingClientRect();
      setTheme(event.clientX < left + width / 2 ? "night" : "day");
    } else setTheme(themeState.day ? "night" : "day");
  };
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
  onclick={toggle}
  class="theme-toggle inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center {spacing} {passedClasses}"
>
  {#if variant === "icon"}
    <!-- The bar's switch (the operator, 2026-12-02: "make it a switch rather
         than just as sun/moon"): the menu row's switch, between a moon for
         Night and a sun for Day, so the knob points at the theme it shows. -->
    <span class="inline-flex" data-testid="theme-night" aria-hidden="true">
      <Moon size={16} />
    </span>
    <span bind:this={track} class="switch" data-testid="theme-switch" aria-hidden="true">
      <span></span>
    </span>
    <span class="inline-flex" data-testid="theme-day" aria-hidden="true">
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
