<script lang="ts">
  import { SliceZone } from "@prismicio/svelte";
  import { components } from "$lib/slices";

  let { data } = $props();
</script>

<!-- The page's one h1. Her pages open on display type, a reel or a grid rather
     than a title line, so it is for screen readers and search only. -->
{#if data.title}<h1 class="sr-only">{data.title}</h1>{/if}
<SliceZone slices={data.page.data.slices} {components} />
