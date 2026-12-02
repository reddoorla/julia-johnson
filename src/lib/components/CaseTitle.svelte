<script lang="ts">
  // A case-study title, "Name - Role", set as two steps: the name in the class
  // the caller gives (a serif step), the role on its own line in the sheet's
  // label step's size and tracking in muted ink. The separator stays in the
  // text, visually hidden, so the accessible name and textContent are her
  // title, character for character. The role keeps her own case: the label
  // step's capitals are a text-transform, and Chrome puts a transform into
  // the accessible name ("LIVE ACTION CAMPAIGN"). A title with no " - "
  // renders as the name alone.
  import { titleParts } from "$lib/utils/titleParts";

  let { title, nameClass = "" }: { title: string; nameClass?: string } = $props();
  const parts = $derived(titleParts(title));
</script>

<span class="block {nameClass}">{parts.name}</span>{#if parts.role}<span class="sr-only">
    {parts.separator}
  </span><span class="mt-2 block font-body text-label break-words text-ink-muted">
    {parts.role}
  </span>{/if}
