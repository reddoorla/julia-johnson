<script lang="ts">
  import Play from "@lucide/svelte/icons/play";

  // The quiet mark that says "this is a video" over a gallery tile's poster
  // (the operator, 2026-12-14: "v light play button to show it's a video over
  // top, but they should read as images in the gallery"). At rest it is a thin
  // white ring around an outline glyph, with a soft shadow so it holds on a
  // bright poster. It firms up, filled on a dark disc, when the tile's own
  // `group/tile` (the play button) is hovered or holds keyboard focus. The
  // group is named because a plain `group-hover` matches any `.group`
  // ancestor: inside the wall's "Show more" <details>, one hover lit every
  // mark in the fold (review round 1). Decorative: the button around
  // it carries the name.
</script>

<span
  class="pointer-events-none absolute top-1/2 left-1/2 flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/70 text-white/85 drop-shadow-[0_1px_3px_rgb(0_0_0/0.55)] transition-[background-color,border-color,color] duration-200 ease-out group-hover/tile:border-white group-hover/tile:bg-black/45 group-hover/tile:text-white group-focus-visible/tile:border-white group-focus-visible/tile:bg-black/45 group-focus-visible/tile:text-white motion-reduce:transition-none [&_svg]:fill-transparent group-hover/tile:[&_svg]:fill-current group-focus-visible/tile:[&_svg]:fill-current"
  aria-hidden="true"
>
  <Play size={22} strokeWidth={1.25} class="translate-x-px" />
</span>
