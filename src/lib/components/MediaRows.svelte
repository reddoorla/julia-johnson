<script lang="ts" generics="T extends RowItem">
  import type { Snippet } from "svelte";
  import type { Placed, Row, RowItem } from "$lib/media/rows";

  // Lays out rows from $lib/media/rows. On a wide screen a row is one line, and
  // each item's flex-grow is proportional to its aspect ratio, so the row's items share one
  // height. A row never stands taller than `cap`: past it, the row narrows
  // and centres. On a phone a row is a stack of its `lines`: one item, or a
  // pair at one height. On a tablet (768 to 1023px) a row with a `split`
  // breaks onto a second line there, and each line shares one height.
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
     items". Rows and lines are generic wrappers between the list and its items. -->
<div class="media-rows {passedClasses}" role="list" style:--cap={cap}>
  {#each rows as row, r (r)}
    <div class="media-row" style:--sum={row.sum} style:--n={row.items.length}>
      {#each row.lines as line, l (l)}
        <div class="media-line">
          {#each line as placed (placed.index)}
            {#if row.split !== undefined && row.items[row.split] === placed}
              <!-- An item a whole line wide and one gap tall: the row wraps here. -->
              <div class="media-break" aria-hidden="true"></div>
            {/if}
            <!-- flex-grow is the ratio scaled up: grow factors that sum to
                 under 1 fill only that share of the line, so a lone portrait
                 (0.56) would take 56% of its row. -->
            <div
              class="media-cell"
              role="listitem"
              style:--r={placed.item.ratio}
              style:--g={placed.item.ratio * 1000}
            >
              <div class="media-frame">
                {@render cell(placed, row)}
              </div>
            </div>
          {/each}
        </div>
      {/each}
    </div>
  {/each}
</div>

<style>
  /* The brand sheet's gallery gap: 12px on a phone, 16px from md. On a phone
     a row is a stack of lines, each one item or a pair at one height. */
  .media-rows,
  .media-row {
    --gap: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: var(--gap);
  }
  .media-line {
    display: flex;
    gap: var(--gap);
  }
  .media-cell {
    flex: var(--g) 1 0%;
    min-width: 0;
  }
  /* Never taller than the cap: a portrait on a phone narrows and centres. */
  .media-frame {
    position: relative;
    aspect-ratio: var(--r);
    width: 100%;
    max-width: calc(var(--cap) * var(--r));
    margin-inline: auto;
  }
  /* From md a row is one line: its lines dissolve, and its items share one
     height. */
  @media (min-width: 768px) {
    .media-rows,
    .media-row {
      --gap: 1rem;
    }
    .media-row {
      flex-direction: row;
      width: 100%;
      max-width: calc(var(--cap) * var(--sum) + (var(--n) - 1) * var(--gap));
      margin-inline: auto;
    }
    .media-line {
      display: contents;
    }
    .media-frame {
      max-width: none;
    }
    /* Items start from zero width, so a row wraps only at its break, and the
       break is the gap between its lines. */
    .media-row {
      flex-wrap: wrap;
      row-gap: 0;
    }
  }
  .media-break {
    display: none;
  }
  /* A tablet breaks a split row in two; each line's items share one height,
     because each line shares out its own free width by the ratios. The break
     takes a line of its own, one gap tall. */
  @media (min-width: 768px) and (max-width: 1023.98px) {
    .media-break {
      display: block;
      flex-basis: 100%;
      height: var(--gap);
    }
  }
</style>
