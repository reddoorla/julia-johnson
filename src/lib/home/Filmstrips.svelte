<script lang="ts">
  import { PrismicImage } from "@prismicio/svelte";
  import { titleParts, type TitleParts } from "$lib/utils/titleParts";
  import type { HomeProject } from "$lib/home-load";

  // Direction B, filmstrips: each project is one strip of its frames, edge to
  // edge, scrolled sideways, and the strips stack so all seven are in about
  // two screens at 1280 (Julia's notes, 2026-12-03: less scroll, and "maybe
  // the width margins can be removed so photo strips can elongate?"). A strip
  // leads with a slate (her "Name - Role"), then her cover, her stills and
  // her films' posters, all at one height.
  //
  // The whole strip is one link to the project, named by its slate (her
  // title; on a phone the slate is visually hidden, still its name): a
  // sideways scroll on a trackpad, a swipe or the arrow keys moves it (with
  // the link focused, the arrow keys scroll the strip it sits in), and a
  // click opens the project, where every still opens full screen.
  let { projects }: { projects: HomeProject[] } = $props();

  /** At most this many frames a strip: enough to show the range, not the
   *  whole set (the project's own overview does that). */
  const MAX_FRAMES = 14;
  const framesOf = (p: HomeProject) =>
    [...(p.thumbnail ? [p.thumbnail] : []), ...p.stills.map((s) => s.image), ...p.posters].slice(
      0,
      MAX_FRAMES,
    );
  const ratio = (f: { dimensions?: { width: number; height: number } | null }) =>
    f.dimensions ? f.dimensions.width / f.dimensions.height : 16 / 9;
</script>

{#snippet title(parts: TitleParts)}
  <span class="block font-heading text-xl leading-tight group-hover:underline md:text-2xl">
    {parts.name}
  </span>{#if parts.role}<span class="sr-only">{parts.separator}</span><span
      class="mt-1 block font-body text-label text-ink-muted"
    >
      {parts.role}
    </span>{/if}
{/snippet}

<section aria-labelledby="work-heading" class="w-full pt-3 pb-6 md:pb-8">
  <h2 id="work-heading" class="sr-only">Work</h2>
  <ul class="flex flex-col gap-1 max-md:gap-2" data-testid="filmstrips">
    {#each projects as project (project.uid)}
      {@const parts = titleParts(project.title)}
      {@const frames = framesOf(project)}
      <!-- From md the slate leads the strip as its first frame; on a phone a
           slate 104px tall cannot hold a long role (Borderlands' is three
           lines), so the title sits over the strip instead, as a second way
           in for a tap that keyboards and screen readers skip (the strip's
           own link keeps its slate, visually hidden, as its name). -->
      <li class="group">
        <a
          href={project.href}
          class="block px-4 pt-3 pb-2 md:hidden"
          tabindex="-1"
          aria-hidden="true"
        >
          {@render title(parts)}
        </a>
        <div class="strip overflow-x-auto overscroll-x-contain">
          <a href={project.href} class="flex w-max gap-1" data-testid="strip-project">
            <span
              class="slate shrink-0 flex-col justify-end bg-surface px-5 pb-4 max-md:sr-only md:flex"
            >
              {@render title(parts)}
            </span>
            {#each frames as frame, i (i)}
              <span class="frame block shrink-0 bg-black" style:--r={ratio(frame)}>
                <PrismicImage
                  field={frame}
                  alt=""
                  widths={[160, 240, 360, 480]}
                  sizes="(min-width: 768px) 260px, 180px"
                  loading={i < 6 ? "eager" : "lazy"}
                  class="h-full w-full object-cover"
                />
              </span>
            {/each}
          </a>
        </div>
      </li>
    {/each}
  </ul>
</section>

<style>
  /* One height for every frame: 104px on a phone, 128px from md, so seven
     strips and the reel come to about two screens at 1280. */
  .strip {
    --h: 6.5rem;
    scrollbar-width: none;
  }
  .strip::-webkit-scrollbar {
    display: none;
  }
  .slate {
    height: var(--h);
    width: 15rem;
  }
  @media (min-width: 768px) {
    .strip {
      --h: 8rem;
    }
  }
  .frame {
    height: var(--h);
    width: calc(var(--h) * var(--r));
  }
  @media (prefers-reduced-motion: no-preference) {
    .frame :global(img) {
      transition: opacity 300ms;
    }
    a:hover .frame :global(img) {
      opacity: 0.85;
    }
  }
</style>
