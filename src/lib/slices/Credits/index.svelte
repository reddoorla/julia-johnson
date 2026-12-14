<script lang="ts">
  import { headerClass } from "$lib/utils/headerFace";
  import type { Content } from "@prismicio/client";
  import type { SliceComponentProps } from "@prismicio/svelte";
  import ContentBand from "$lib/components/ContentBand.svelte";

  let { slice }: SliceComponentProps<Content.CreditsSlice> = $props();
  const credits = $derived((slice.primary.credits ?? []).filter((c) => c.role || c.name));
</script>

<ContentBand
  sliceType={slice.slice_type}
  variation={slice.variation}
  contentClass="@container max-w-7xl px-5 py-8 md:px-8 md:py-12"
>
  {#if slice.primary.heading}
    <h2 class="mb-4 {headerClass(slice.primary.heading)}" aria-label={slice.primary.heading}>
      {slice.primary.heading}
    </h2>
  {/if}
  {#if credits.length}
    <!-- Each credit spans two of the list's rows, its label's and its name's,
         and shares them with its neighbours (a subgrid): a label that wraps
         to two lines moves every name in its row down together, so no name
         sits below the one beside it (#33). -->
    <dl class="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
      {#each credits as credit, i (i)}
        <div class="row-span-2 grid grid-rows-subgrid gap-y-1">
          <dt class="type-kicker text-ink-muted">{credit.role}</dt>
          <dd>{credit.name}</dd>
        </div>
      {/each}
    </dl>
  {/if}
</ContentBand>
