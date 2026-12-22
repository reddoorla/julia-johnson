<script lang="ts">
  import { SliceZone } from "@prismicio/svelte";
  import { components } from "$lib/slices";

  let { data } = $props();
</script>

<!-- The model has no title field, so the one h1 is the meta title, for screen
     readers and search, as on a page. -->
{#if data.title}<h1 class="sr-only">{data.title}</h1>{/if}
<SliceZone slices={data.page.data.slices} {components} />
