<script lang="ts">
  import RichTextBody from "$lib/components/RichTextBody.svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";
  import type { Content } from "@prismicio/client";

  let { slice }: { slice: Content.TextBlockSlice } = $props();
</script>

<!-- A blog post's body copy (the slice exists only in blog_post's zone,
     adopted from her Prismic repository, P1-164b). RichText's rendering on
     RichText's measure, but set left: it is running prose, not a centered
     section opener. -->
<ContentBand
  sliceType={slice.slice_type}
  variation={slice.variation}
  contentClass="richtext-block max-w-3xl px-6 py-10"
>
  <RichTextBody field={slice.primary.text} />
</ContentBand>
