<!--
  A case-study title, "Name - Role", set as two steps: the name in the class
  the caller gives (a serif step), the role on its own line in the sheet's
  label step and muted ink. The separator stays in the text, visually hidden,
  so the accessible name and textContent are her title, character for
  character. A title with no " - " renders as the name alone.
-->
<script lang="ts">
  import { titleParts } from "$lib/utils/titleParts";

  let {
    title,
    nameClass = "",
    roleClass = "",
  }: { title: string; nameClass?: string; roleClass?: string } = $props();
  const parts = $derived(titleParts(title));
</script>

<span class="block {nameClass}">{parts.name}</span>{#if parts.role}<span class="sr-only">
    {parts.separator}
  </span><span class="mt-2 block font-body text-label text-ink-muted uppercase {roleClass}">
    {parts.role}
  </span>{/if}
