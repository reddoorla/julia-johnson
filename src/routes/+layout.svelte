<script lang="ts">
  import PrismicPreview from "$lib/components/PrismicPreview.svelte";
  import { page } from "$app/state";
  import { afterNavigate, beforeNavigate, onNavigate } from "$app/navigation";
  import { onMount } from "svelte";
  import { repositoryName } from "$lib/prismicio";
  import "../app.css";
  import Seo from "$lib/components/Seo.svelte";
  import { composeTitle, DEFAULT_OG_IMAGE, isNoindexPage, NOINDEX_ENFORCED } from "$lib/seo";
  import Nav from "$lib/components/Nav.svelte";
  import Footer from "$lib/components/Footer.svelte";
  import { loadSiteConfig, footerColumns } from "$lib/site-config";
  import { disableSmoothScroll, restoreSmoothScroll } from "$lib/utils/instantNavScroll";
  import { browserSwapEnv, crossFadePageSwap } from "$lib/utils/pageSwap";
  import { prefersReducedMotion } from "$lib/transitions";

  let { data, children } = $props();

  // Site chrome from src/lib/site-config.json (empty stub → logo-only Nav +
  // placeholder Footer). A route's own page data takes precedence in each
  // chrome component.
  const siteConfig = loadSiteConfig();

  // Kit's own post-nav scroll (top / hash anchor / popstate restore) runs
  // instantly instead of gliding under app.css's smooth-scroll. See the util.
  beforeNavigate(disableSmoothScroll);
  afterNavigate(restoreSmoothScroll);

  // The page swap: the content cross-fades and the nav and footer stay put
  // (src/lib/utils/pageSwap.ts). It replaced TransitionOverlay's full-screen
  // black wash, which covered the nav too, so every page change read as the
  // whole site redrawing.
  onNavigate((navigation) => crossFadePageSwap(navigation, browserSwapEnv(prefersReducedMotion())));

  // Evidence that script has taken the page over, for tests/smoke/routes.ts
  // (reddoor-maintenance#947): only a mounted root layout writes it, so it is
  // absent with scripting off, with the bundle missing, and before hydration.
  // Nothing styles from it.
  onMount(() => {
    document.documentElement.dataset.hydrated = "";
  });
</script>

<!-- Single head source for the whole app. Static routes feed their title
     (and optional description/image) through `page.data`; per-page <svelte:head>
     title overrides would desync og:title, so pages set data, not tags. -->
<Seo
  title={composeTitle(page.data.meta_title || page.data.title)}
  description={page.data.meta_description}
  image={page.data.meta_image || DEFAULT_OG_IMAGE || undefined}
  imageAlt={page.data.meta_image_alt}
  url={page.url}
  noindex={NOINDEX_ENFORCED && isNoindexPage(page.url.pathname, page.data)}
/>
<!-- The skip link shows over the nav's corner, so it takes the nav's own
     ground and ink: its ring (the text colour, app.css) is drawn on the nav.
     White with black text, it drew a black ring on Night's black nav, 1:1
     (julia-johnson#48). -->
<a
  href="#main-content"
  class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-100 focus:bg-ground focus:text-ink focus:px-4 focus:py-2 focus:rounded focus:shadow"
>
  Skip to main content
</a>
<!-- Chrome renders from page data when a route supplies navLinks/footerColumns,
     else from the site-config stub. Each component applies its own
     page-data-over-config precedence. -->
<div class="flex flex-col min-h-screen">
  <Nav
    navLinks={page.data.navLinks}
    items={siteConfig.nav.items}
    logo={siteConfig.nav.logo}
    currentPath={page.url.pathname}
  />

  <!-- Clears the fixed nav: its home link is held at 46px tall below lg and
       68px from lg (the old logotype's height), plus 12px of padding each side;
       a bar the reader's text makes taller is cleared too (`--nav-clear`,
       app.css). -->
  <main
    id="main-content"
    tabindex="-1"
    class="flex-1 pt-[max(4.5rem,var(--nav-clear))] lg:pt-[max(6rem,var(--nav-clear))]"
  >
    {@render children?.()}
  </main>

  <Footer
    columns={footerColumns(page.data.footerColumns, siteConfig)}
    socials={siteConfig.footer.socials}
    owner={siteConfig.footer.owner}
    text={siteConfig.footer.text}
  />
</div>
{#if data.isPreviewSession}
  <PrismicPreview {repositoryName} />
{/if}
