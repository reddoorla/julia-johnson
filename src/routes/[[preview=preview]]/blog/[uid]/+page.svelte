<script lang="ts">
  import { SliceZone } from "@prismicio/svelte";
  import { components } from "$lib/slices";

  let { data } = $props();
</script>

<!-- The page's one h1, for screen readers and search, as on a page. The loader
     always finds words for it (postTitle in $lib/blog-post-load). How a post
     shows its title waits for a blog design. -->
<h1 class="sr-only">{data.title}</h1>
<SliceZone slices={data.page.data.slices} {components} />
