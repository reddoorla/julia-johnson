<script lang="ts">
  import Moon from "@lucide/svelte/icons/moon";
  import Sun from "@lucide/svelte/icons/sun";
  import { onMount } from "svelte";
  import { setTheme, syncTheme, themeState } from "$lib/theme.svelte";

  interface Props {
    /** Classes for the button. The nav bar and the phone menu draw the same
     *  switch, a moon and a sun at its ends: one toggle button named "Light
     *  theme". */
    class?: string;
  }

  let { class: passedClasses = "" }: Props = $props();

  // The state lives in $lib/theme.svelte.ts, shared by every toggle. The
  // server cannot know the visitor's choice, so it renders Night; the head
  // script in app.html puts Day on <html> and on these buttons' aria-pressed
  // before hydration, and syncTheme reads it once mounted. The switch's knob
  // does not wait for any of that: CSS places it from <html>'s attribute, so
  // a Day page never shows Night's first.
  onMount(syncTheme);

  // The moon and sun are labels. A press anywhere on the switch flips the
  // theme, as a plain switch does, and the knob shows the result at once. Six
  // rules that made a press on the moon or the sun choose that side each
  // left a hole (#63, rounds 1 to 5: a glyph box, a zoomed edge, Firefox's
  // assistive-tech click at the centre, a slip off an end; #68; then a race
  // between two quick presses), so the operator chose the plain switch
  // (2026-12-02: "whole switch toggles").
  const toggle = () => setTheme(themeState.day ? "night" : "day");
</script>

<!-- A toggle button with a fixed name: a screen reader reads "Light theme,
     toggle button, not pressed", then "pressed" once it is on. The name never
     changes with the state, so the state is what is announced. Hidden without
     script by app.html's <noscript> style, since it cannot work there. -->
<button
  type="button"
  data-theme-toggle
  aria-pressed={themeState.day}
  aria-label="Light theme"
  onclick={toggle}
  class="theme-toggle inline-flex min-h-11 min-w-11 cursor-pointer justify-center items-stretch {passedClasses}"
>
  <!-- The switch (the operator, 2026-12-02: "make it a switch rather than just
       as sun/moon"), between a moon for Night and a sun for Day, so the knob
       points at the theme it shows. The phone menu draws the same one (the
       operator, 2026-12-02: "toggle is confusing on mobile"; its row read
       "Light theme" with the switch off, on a white panel, on Night). -->
  <span class="inline-flex items-center pr-1.5 pl-2" data-testid="theme-night" aria-hidden="true">
    <Moon size={16} />
  </span>
  <span class="switch self-center" data-testid="theme-switch" aria-hidden="true">
    <span></span>
  </span>
  <span class="inline-flex items-center pr-2 pl-1.5" data-testid="theme-day" aria-hidden="true">
    <Sun size={16} />
  </span>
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
