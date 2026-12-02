<script lang="ts">
  import Moon from "@lucide/svelte/icons/moon";
  import Sun from "@lucide/svelte/icons/sun";
  import { onMount } from "svelte";
  import { currentTheme, setTheme } from "$lib/theme";

  interface Props {
    /** `icon` is the nav bar's 44px glyph button; `text` is the phone menu's
     *  labelled row. Both are one toggle button named "Light theme". */
    variant?: "icon" | "text";
    class?: string;
  }

  let { variant = "icon", class: passedClasses = "" }: Props = $props();

  // The server cannot know the visitor's choice, so it renders Night, and the
  // head script may already have put Day on <html>. Read it once mounted. The
  // glyph does not wait for this: it is chosen in CSS from <html>'s
  // attribute, so a Day page never shows Night's glyph first.
  let day = $state(false);
  onMount(() => {
    day = currentTheme() === "day";
  });

  const toggle = () => {
    day = !day;
    setTheme(day ? "day" : "night");
  };
</script>

<!-- A toggle button with a fixed name: a screen reader reads "Light theme,
     toggle button, not pressed", then "pressed" once it is on. The name never
     changes with the state, so the state is what is announced. Hidden without
     script by app.html's <noscript> style, since it cannot work there. -->
<button
  type="button"
  data-theme-toggle
  aria-pressed={day}
  aria-label={variant === "icon" ? "Light theme" : undefined}
  onclick={toggle}
  class="theme-toggle inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-3 {passedClasses}"
>
  <!-- The glyph shows where the button goes: a sun on Night, a moon on Day. -->
  <span class="glyph-to-day inline-flex" aria-hidden="true"><Sun size={20} /></span>
  <span class="glyph-to-night inline-flex" aria-hidden="true"><Moon size={20} /></span>
  {#if variant === "text"}
    <span>Light theme</span>
  {/if}
</button>

<style>
  .glyph-to-night {
    display: none;
  }
  :global([data-theme="day"]) .glyph-to-day {
    display: none;
  }
  :global([data-theme="day"]) .glyph-to-night {
    display: inline-flex;
  }
</style>
