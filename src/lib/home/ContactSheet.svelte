<script lang="ts">
  import { PrismicImage } from "@prismicio/svelte";
  import CaseTitle from "$lib/components/CaseTitle.svelte";
  import { isFilled, type ImageField } from "@prismicio/client";
  import type { HomeProject } from "$lib/home-load";

  // Direction A, the contact sheet: every project on one sheet, edge to edge,
  // so the whole body of work is in the first screen at 1280×800 (Julia's
  // notes, 2026-12-03: "as much fit in a single first click view as
  // possible"). Her covers are wide art with the titles baked in, shown whole
  // (contain, never cropped); her "Name - Role" sits under each. The last
  // frame is Nairobi, her own photo project (its first photo, cropped to the
  // frame: it is a photo, not titled art), so a four-wide sheet ends full.
  let {
    projects,
    nairobiCover = null,
  }: { projects: HomeProject[]; nairobiCover?: ImageField | null } = $props();
</script>

<section aria-labelledby="work-heading" class="w-full pt-4 pb-8 md:pb-10">
  <h2 id="work-heading" class="sr-only">Work</h2>
  <ul class="grid grid-cols-2 gap-1 md:grid-cols-4" data-testid="contact-sheet">
    {#each projects as project (project.uid)}
      <li>
        <a href={project.href} class="group block" data-testid="sheet-project">
          <div class="aspect-video overflow-hidden bg-black">
            {#if project.thumbnail}
              <PrismicImage
                field={project.thumbnail}
                alt=""
                widths={[320, 480, 640, 960]}
                sizes="(min-width: 768px) 25vw, 50vw"
                class="sheet-img h-full w-full object-contain"
              />
            {/if}
          </div>
          <span class="block px-3 pt-2 pb-3 md:px-4">
            <CaseTitle
              title={project.title}
              nameClass="font-heading text-xl leading-tight group-hover:underline md:text-2xl"
            />
          </span>
        </a>
      </li>
    {/each}
    {#if nairobiCover && isFilled.image(nairobiCover)}
      <li>
        <a href="/nairobi" class="group block" data-testid="sheet-project">
          <div class="aspect-video overflow-hidden bg-black">
            <PrismicImage
              field={nairobiCover}
              alt=""
              widths={[320, 480, 640, 960]}
              sizes="(min-width: 768px) 25vw, 50vw"
              class="sheet-img h-full w-full object-cover"
            />
          </div>
          <span class="block px-3 pt-2 pb-3 md:px-4">
            <span
              class="block font-heading text-xl leading-tight group-hover:underline md:text-2xl"
            >
              Nairobi
            </span>
          </span>
        </a>
      </li>
    {/if}
  </ul>
</section>

<style>
  @media (prefers-reduced-motion: no-preference) {
    a :global(.sheet-img) {
      transition: transform 400ms var(--ease-fast-slow);
    }
    a:hover :global(.sheet-img) {
      transform: scale(1.03);
    }
  }
</style>
