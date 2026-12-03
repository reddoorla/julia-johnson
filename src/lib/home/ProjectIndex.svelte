<script lang="ts">
  import { PrismicImage } from "@prismicio/svelte";
  import { titleParts } from "$lib/utils/titleParts";
  import type { HomeProject } from "$lib/home-load";

  // Direction C, the index: her projects as a list of names, with one large
  // picture beside it that follows the pointer or the keyboard (Julia's
  // notes, 2026-12-03: as much as possible in the first view). Set in
  // Newsreader, so the names can show a weight Instrument Serif does not
  // have: a name steps from 300 to 600 as it is picked. On a phone, a list
  // with each cover beside its name.
  //
  // Without JavaScript the picture is the first project's and every name is
  // still a link: the hover only changes which cover shows.
  let { projects }: { projects: HomeProject[] } = $props();
  let active = $state(0);
</script>

<section aria-labelledby="work-heading" class="w-full pb-8 md:pb-10">
  <h2 id="work-heading" class="sr-only">Work</h2>
  <div class="md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start">
    <ol class="px-5 pt-4 md:px-8 md:pt-6 lg:pl-12" data-testid="project-index">
      {#each projects as project, i (project.uid)}
        {@const parts = titleParts(project.title)}
        <li class="border-b border-line first:border-t">
          <a
            href={project.href}
            class="group flex items-center gap-4 py-3 md:py-2.5"
            data-active={i === active ? "" : undefined}
            data-testid="index-project"
            onpointerenter={() => (active = i)}
            onfocus={() => (active = i)}
          >
            <!-- A phone's cover, beside its name. -->
            <span class="block aspect-video w-28 shrink-0 overflow-hidden bg-black md:hidden">
              {#if project.thumbnail}
                <PrismicImage
                  field={project.thumbnail}
                  alt=""
                  widths={[160, 240, 360]}
                  sizes="112px"
                  class="h-full w-full object-cover"
                />
              {/if}
            </span>
            <span class="min-w-0">
              <span
                class="index-name block font-heading text-2xl leading-tight group-hover:underline md:text-[2rem]"
              >
                {parts.name}
              </span>{#if parts.role}<span class="sr-only">{parts.separator}</span><span
                  class="mt-0.5 block font-body text-label text-ink-muted"
                >
                  {parts.role}
                </span>{/if}
            </span>
          </a>
        </li>
      {/each}
    </ol>

    <!-- The picture runs to the window's right edge. Decorative: each name
         is the link, and the cover's title is baked into the art. -->
    <div class="sticky top-24 hidden pt-6 md:block" aria-hidden="true">
      <div class="relative aspect-video w-full overflow-hidden bg-black">
        {#each projects as project, i (project.uid)}
          {#if project.thumbnail}
            <PrismicImage
              field={project.thumbnail}
              alt=""
              widths={[640, 960, 1280, 1600]}
              sizes="58vw"
              loading={i === 0 ? "eager" : "lazy"}
              class="cover absolute inset-0 h-full w-full object-contain {i === active
                ? 'opacity-100'
                : 'opacity-0'}"
            />
          {/if}
        {/each}
      </div>
    </div>
  </div>
</section>

<style>
  /* The weight is the hover: 300 at rest, 600 picked. On a phone nothing
     is picked (no picture follows), so every name is 400. */
  .index-name {
    font-weight: 400;
  }
  @media (min-width: 768px) {
    .index-name {
      font-weight: 300;
    }
    [data-active] .index-name {
      font-weight: 600;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .index-name {
      transition: font-weight 200ms;
    }
    div :global(.cover) {
      transition: opacity 250ms;
    }
  }
</style>
