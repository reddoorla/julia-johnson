<script lang="ts" generics="T extends RowItem">
  import type { Snippet } from "svelte";
  import type { Placed, Row, RowItem } from "$lib/media/rows";

  // Lays out rows from $lib/media/rows. On a wide screen a row is one line, and
  // each item's flex-grow is its aspect ratio, so the row's items share one
  // height. A row never stands taller than `cap`: past it, the row narrows
  // and centres. On a phone a row wraps: an item marked `solo` takes a line
  // of its own, and two that are not share one.
  let {
    rows,
    cell,
    cap = "80svh",
    class: passedClasses = "",
  }: {
    rows: Row<T>[];
    /** Renders one item into a frame already sized to its aspect ratio. */
    cell: Snippet<[Placed<T>, Row<T>]>;
    /** The tallest a row may stand (a CSS length). */
    cap?: string;
    class?: string;
  } = $props();
</script>

<!-- One list, as the grids it replaced were: a screen reader hears "list, N
     items". A row is a generic wrapper between the list and its items. -->
<div class="media-rows {passedClasses}" role="list" style:--cap={cap}>
  {#each rows as row, r (r)}
    <div class="media-row" style:--sum={row.sum} style:--n={row.items.length}>
      {#each row.items as placed (placed.index)}
        <div
          class="media-cell"
          role="listitem"
          class:solo={placed.solo}
          style:--r={placed.item.ratio}
        >
          <div class="media-frame">
            {@render cell(placed, row)}
          </div>
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  /* The brand sheet's gallery gap: 12px on a phone, 16px from md. */
  .media-rows {
    --gap: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: var(--gap);
  }
  .media-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap);
  }
  .media-cell {
    flex: var(--r) 1 0%;
    min-width: 0;
  }
  .media-cell.solo {
    flex-basis: 100%;
  }
  /* Never taller than the cap: a portrait on a phone narrows and centres. */
  .media-frame {
    position: relative;
    aspect-ratio: var(--r);
    width: 100%;
    max-width: calc(var(--cap) * var(--r));
    margin-inline: auto;
  }
  @media (min-width: 768px) {
    .media-rows {
      --gap: 1rem;
    }
    .media-row {
      flex-wrap: nowrap;
      width: 100%;
      max-width: calc(var(--cap) * var(--sum) + (var(--n) - 1) * var(--gap));
      margin-inline: auto;
    }
    .media-cell.solo {
      flex-basis: 0%;
    }
    .media-frame {
      max-width: none;
    }
  }
</style>
