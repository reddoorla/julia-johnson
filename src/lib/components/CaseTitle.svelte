<script lang="ts">
  // A case-study title, "Name - Role", set as two steps: the name, then the
  // role on its own line as a kicker (her spec: 11 to 12px capitals, +0.08em,
  // muted ink). The separator stays in the text, visually hidden, so the
  // accessible name and textContent are her title, character for character;
  // any capitals (the display face, the kicker) are a text-transform for the
  // same reason.
  //
  // The name is always in the display face, `displayClass` (Julia, 2026-12-08:
  // "consistency of headers to the big all caps header font"). Her 12-03 rule
  // set a name of 20 characters or more in Space Grotesk; it is retired, so
  // "NBA 2K Global Mass Reveal" sits in capitals like "NBA 2K Mart" beside it.
  // `nameClass` adds to it. A title with no " - " renders as the name alone.
  import { titleParts } from "$lib/utils/titleParts";

  let {
    title,
    nameClass = "",
    displayClass = "type-display",
  }: { title: string; nameClass?: string; displayClass?: string } = $props();
  const parts = $derived(titleParts(title));
  // Only the dash is hidden: the spaces either side stay in the text, so the
  // visible text reads "Name Role" as two words, not "NameRole" (axe's
  // label-in-name check joins the visible text with nothing between blocks).
  const sep = $derived({
    before: parts.separator.slice(0, 1),
    dash: parts.separator.slice(1, -1),
    after: parts.separator.slice(-1),
  });
</script>

<span class="block {displayClass} {nameClass}" data-case-name>
  {parts.name}
</span>{#if parts.role}{sep.before}<span class="sr-only">{sep.dash}</span>{sep.after}<span
    class="mt-2 block type-kicker break-words text-ink-muted"
  >
    {parts.role}
  </span>{/if}
