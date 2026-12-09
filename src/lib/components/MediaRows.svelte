<script lang="ts" generics="T extends RowItem">
  import type { Snippet } from "svelte";
  import type { Placed, Row, RowItem } from "$lib/media/rows";

  // Lays out rows from $lib/media/rows. On a wide screen a row is one line, and
  // each item's flex-grow is proportional to its aspect ratio, so the row's items share one
  // height. A row never stands taller than `cap`: past it, the row narrows
  // and centres (in tablet tiers, each line does). On a phone a row is a stack of its `lines`: one item, or a
  // pair at one height. With tablet tiers (768 to 1023, then 1024 to
  // 1279px), the rows and lines dissolve there and the whole gallery flows as
  // one wrapping line, broken where that tier's own rows start; each line
  // shares one height.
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
<div
  class="media-rows {passedClasses}"
  class:tiered={(rows[0]?.items[0]?.tiers.length ?? 0) > 0}
  role="list"
  style:--cap={cap}
>
  {#each rows as row, r (r)}
    <div class="media-row" style:--sum={row.sum} style:--n={row.items.length}>
      {#each row.lines as line, l (l)}
        <div class="media-line">
          {#each line as placed (placed.index)}
            {#each placed.tiers as tier, t (t)}
              {#if tier.start && placed !== rows[0].items[0]}
                <!-- An item a whole line wide and one gap tall: in its tier's
                     widths the gallery wraps here. -->
                <div class="media-break tier-{t}" aria-hidden="true"></div>
              {/if}
            {/each}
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
  }
  .media-break {
    display: none;
  }
  /* In a tier's widths the gallery is one wrapping line of items, which start
     from zero width and so wrap only at a break: each line then shares out
     its own free width by the ratios, at one height. A break takes a line of
     its own, one gap tall, in place of the gap between lines. */
  @media (min-width: 768px) and (max-width: 1279.98px) {
    .tiered {
      flex-direction: row;
      flex-wrap: wrap;
      row-gap: 0;
      justify-content: center;
    }
    .tiered .media-row {
      display: contents;
    }
    /* With the rows dissolved their cap goes too, so each cell carries it (Mass
       Reveal's one 3:2 stood 800px on a 1279×800 screen). The cell, not the
       frame: a capped cell stops growing, so a capped line narrows and centres
       as a block with its gaps intact. A capped frame centred in an uncapped
       cell spread two 9:16s 248px apart at 1279×800. */
    .tiered .media-cell {
      max-width: calc(var(--cap) * var(--r));
    }
  }
  @media (min-width: 768px) and (max-width: 1023.98px) {
    .media-break.tier-0 {
      display: block;
      flex-basis: 100%;
      height: var(--gap);
    }
  }
  @media (min-width: 1024px) and (max-width: 1279.98px) {
    .media-break.tier-1 {
      display: block;
      flex-basis: 100%;
      height: var(--gap);
    }
  }
</style>
