<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Menu from "@lucide/svelte/icons/menu";
  import X from "@lucide/svelte/icons/x";
  import { afterNavigate } from "$app/navigation";
  import { tick } from "svelte";
  import { trapFocus } from "$lib/actions/trapFocus";
  import { samePath, underPath } from "$lib/utils/preNavIntercept";
  import { fade } from "$lib/transitions";
  import ThemeToggle from "./ThemeToggle.svelte";
  import type { NavItem, NavLogo } from "$lib/site-config";

  interface NavLink {
    text: string;
    href: string;
  }

  interface Props {
    /** Optional per-route override of the `$lib/site-config.json` nav (no
     * route in the bare template supplies this). When non-empty they take
     * precedence — inline links on desktop, a focus-trapped full-screen menu
     * on mobile. */
    navLinks?: NavLink[];
    /** Nav entries — a leaf is a link; an entry with `children` is a dropdown.
     * Omit for a logo-only bar (the bare-template default; comes from
     * site-config). */
    items?: NavItem[];
    /** The site logo (resolved from site-config): her name set in the
     * display face (`text`), or an image (`url`); falls back to "Logo". */
    logo?: NavLogo;
    /** The page's pathname (the layout passes `page.url.pathname`), so the
     * tab for the page showing is marked `aria-current` (julia-johnson#40). */
    currentPath?: string;
  }

  let { navLinks = [], items = [], logo, currentPath }: Props = $props();

  /** `aria-current` for a tab: "page" on its own page (a trailing slash is the
   *  same page, julia-johnson#47), "true" on a page under it, as a case study
   *  sits under Producing: there the tab marks the section, and nothing in the
   *  nav claims to be the page. Styled by its attribute (`aria-[current]:`),
   *  ink and underlined like every link on the sheet in force (the operator,
   *  2026-12-08: links and the current nav item are ink, no accent colour). */
  const currentFor = (href: string | undefined): "page" | "true" | undefined => {
    if (!href || !href.startsWith("/") || currentPath === undefined) return undefined;
    if (samePath(href, currentPath)) return "page";
    if (underPath(currentPath, href)) return "true";
    return undefined;
  };

  /** The current tab's mark: an underline, under the capitals. */
  const CURRENT = "aria-[current]:underline aria-[current]:underline-offset-8";

  let isMenuOpen = $state(false);
  let openButtonEl = $state<HTMLButtonElement>();
  // Which dropdown is expanded. Desktop click-toggles + hover/focus reveal;
  // mobile is a tap accordion.
  let openMobileIndex = $state<number | null>(null);
  let openDesktopIndex = $state<number | null>(null);

  // A route's flat `navLinks` prop override wins when supplied; every other
  // route falls back to the site-config `items`/`logo` dropdown nav.
  const useNavLinks = $derived(navLinks.length > 0);

  const openMenu = () => {
    closedForNavigation = false;
    isMenuOpen = true;
  };
  // The pending page (below) is not cleared here: closed by Escape or the
  // Close while that page loads, the menu goes, and the status saying so goes
  // with it (it lives inside the dialog, for WebKit's sake). The pending page
  // is kept: the route announcer speaks it on arrival. afterNavigate clears it.
  const closeMenu = () => {
    isMenuOpen = false;
    openMobileIndex = null;
  };

  // A menu link that leaves the page keeps the menu up until the new page is
  // in, and the menu closes in the same update (afterNavigate below). The page
  // swap (src/lib/utils/pageSwap.ts) then fades the whole screen from the menu
  // straight to the new page. Closed on the tap instead, the menu vanished in
  // one frame (its fade is local to an inner {#if}, so it never plays) and the
  // OLD page showed before the swap began: measured at 390, white menu, then 2
  // frames of the old page, then the fade. While the new page loads, the
  // tapped link shows it was taken (`pendingHref`, and the status in the menu):
  // on a slow load the menu otherwise sat unchanged and looked dead (julia-johnson#44 review, round 1). A
  // tap that will not navigate here (the page already showing, a modifier or
  // `target` for a new tab, a download, another origin) closes at once, as it
  // always did.
  let closedForNavigation = false;
  let pendingHref = $state<string | null>(null);
  const closeForLink = (event: MouseEvent) => {
    const link = event.currentTarget as HTMLAnchorElement;
    const elsewhere =
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0 ||
      (link.target && link.target !== "_self") ||
      link.hasAttribute("download") ||
      link.origin !== location.origin ||
      samePath(link.pathname, location.pathname);
    if (elsewhere) closeMenu();
    else pendingHref = link.getAttribute("href");
  };

  /** The tapped link underlined and the rest dimmed, while its page loads.
   *  A link that can still be tapped stays readable: at 60% her ink is 4.41:1
   *  on Day's white, enough for the 36px top-level items (the 3:1 large-text
   *  bar), so a body-size link (navLinks, a dropdown's child) dims to 65%,
   *  5.19:1 (#130). Night's ground reads higher at both. The page being left
   *  loses its current-page underline meanwhile, so only the tapped link is
   *  underlined. Forced colours drop the dim. One opacity class per state, so
   *  a child link's own 80% is replaced rather than fought over. */
  const DIM_LARGE = "opacity-60";
  const DIM_BODY = "opacity-65";
  const pendingClass = (href: string | undefined, dim: string, rest = "") =>
    pendingHref === null
      ? rest
      : href === pendingHref
        ? `${rest} underline underline-offset-8`
        : ` ${dim} forced-colors:opacity-100`;
  const pendingLabel = $derived(
    pendingHref === null
      ? ""
      : `Opening ${navLinks.find((l) => l.href === pendingHref)?.text ?? items.flatMap((i) => [i, ...(i.children ?? [])]).find((i) => i.href === pendingHref)?.label ?? "the page"}…`,
  );

  // The bar's height, published on <html> as `--nav-height`: <main>'s top
  // padding and the root's scroll padding (app.css) are never less than it.
  // They were fixed lengths, and with WCAG 1.4.12's text spacing the name took
  // two lines and the bar covered 22px of About's first title (#140). The bar
  // stays `fixed`: `sticky` needs no measuring, but it puts the bar inside the
  // root's scroll padding, and Chromium then scrolled the page up a screenful
  // whenever a control in it took focus, as the menu's trigger does on close.
  let navHeight = $state(0);
  $effect(() => {
    const root = document.documentElement;
    root.style.setProperty("--nav-height", `${navHeight}px`);
    return () => root.style.removeProperty("--nav-height");
  });

  // The menu's status, filled a moment after it is on the page: a live region
  // that arrives already holding its text is usually not announced, as when a
  // menu closed mid-load is reopened before the page arrives (#153).
  const STATUS_DELAY_MS = 100;
  let statusText = $state("");
  $effect(() => {
    if (!isMenuOpen || !pendingLabel) return;
    const label = pendingLabel;
    const timer = setTimeout(() => (statusText = label), STATUS_DELAY_MS);
    return () => {
      clearTimeout(timer);
      statusText = "";
    };
  });

  afterNavigate(async () => {
    pendingHref = null;
    if (!isMenuOpen) return;
    const hadFocus = document.getElementById(MENU_ID)?.contains(document.activeElement) ?? false;
    closedForNavigation = true;
    closeMenu();
    // SvelteKit blurs the tapped link and resets focus to <body>, but the
    // menu was still up, and its focus trap's focusin pulled focus straight
    // back into it. Do the reset again now the menu is gone: <body>, so the
    // next Tab reaches the skip link, not the trigger.
    if (!hadFocus) return;
    await tick();
    const body = document.body;
    body.tabIndex = -1;
    body.focus({ preventScroll: true });
    body.removeAttribute("tabindex");
  });

  /** The overlay's id, so the trigger and the Close can both point at it. The
   *  trigger unmounts while the menu is open and the overlay renders its own
   *  Close in the same slot, so no single element can carry a flipping
   *  aria-expanded — `[aria-controls="nav-menu"]` is the stable handle whose
   *  state reads false then true across the swap. */
  const MENU_ID = "nav-menu";

  // Press feedback that actually fires on touch. `hover:` compiles behind
  // `@media (hover: hover)`, so a phone got no acknowledgement at all from the
  // site's only navigation control — and a tap that looks like nothing happened
  // gets tapped again, the second tap landing after the overlay has mounted and
  // closing it again. `:active` alone would not fix it: a dispatched touchStart
  // leaves `matches(":active")` FALSE in Chromium (measured on
  // beachfront-dentistry at 1440 and 390, held 600ms), so the press is driven by
  // POINTER events and surfaced as `data-pressed`. The `group-active:` variants
  // ride alongside purely for keyboard Space, which browsers do deliver as
  // `:active` and which produces no pointer event.
  //
  // Cleared on up/cancel/leave/blur so a finger that slides off the control, or
  // a drag the browser turns into a scroll, never leaves it stuck looking held.
  let pressedControl = $state<string | null>(null);
  const pressProps = (key: string) => ({
    "data-pressed": pressedControl === key ? "" : undefined,
    onpointerdown: () => (pressedControl = key),
    onpointerup: () => (pressedControl = null),
    onpointercancel: () => (pressedControl = null),
    onpointerleave: () => (pressedControl = null),
    onblur: () => (pressedControl = null),
  });

  // Additive and monochrome on purpose: the glyph dips while held. Beachfront's
  // coloured brand pill is NOT ported — this template ships a neutral
  // placeholder palette with no brand colourway to key it to. The focus ring
  // comes from app.css's `:focus-visible` floor (#133), so neither control
  // needs one of its own.
  const ICON_GLYPH =
    "inline-flex items-center justify-center transition-[opacity,scale] duration-150 ease-out " +
    "motion-reduce:transition-none group-active:scale-90 group-active:opacity-70 " +
    "group-data-[pressed]:scale-90 group-data-[pressed]:opacity-70";
</script>

{#if useNavLinks}
  <!-- navLinks (per-route override) chrome: inline links on desktop,
       focus-trapped full-screen menu on mobile. -->
  <nav
    data-swap-keep="nav"
    bind:offsetHeight={navHeight}
    class="fixed top-0 left-0 z-50 flex w-full items-center justify-between px-8 py-4"
  >
    <a href="/" class="text-lg font-bold">Logo</a>

    <div class="hidden items-center gap-8 lg:flex">
      {#each navLinks as link (link.href)}
        <a href={link.href} class={CURRENT} aria-current={currentFor(link.href)}>{link.text}</a>
      {/each}
      <!-- Night and Day, as in the site-config bar (julia-johnson#50). -->
      <ThemeToggle />
    </div>

    {#if !isMenuOpen}
      <button
        bind:this={openButtonEl}
        type="button"
        class="group flex min-h-11 min-w-11 items-center justify-center lg:hidden"
        onclick={openMenu}
        aria-label="Open menu"
        aria-expanded={isMenuOpen}
        aria-controls={MENU_ID}
        {...pressProps("trigger")}
      >
        <span class={ICON_GLYPH}>
          <Menu size={24} />
        </span>
      </button>
    {/if}
  </nav>
{:else}
  <!-- site-config (#71) chrome: logo + dropdown nav. The bar is the page's
       own ground with ink, black with white on Night and white with black on
       Day, as the brand sheet draws it (the operator, 2026-12-14: "add a dark
       nav"; it was white in both themes until julia-johnson#48). The bar runs
       full-bleed; its row sits in the content's column (max-w-7xl and the same
       gutters), so the wordmark shares the content's left edge and the last
       item its right edge at every width (julia-johnson#35: at 1440 the
       wordmark was at 32px and the content at 104.5px).
       Its height is published for the page to clear (`navHeight`, above). -->
  <nav
    data-swap-keep="nav"
    bind:offsetHeight={navHeight}
    class="fixed top-0 left-0 z-50 w-full border-b border-line bg-ground/95 text-ink backdrop-blur-sm"
  >
    <div
      class="@container mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-3 md:px-8"
    >
      <!-- The bar keeps the height her logotype image gave it (1501×462 at 150px
         wide, 220px from lg: 46.17px and 67.71px tall), so <main>'s top
         padding, the scroll padding and every page under it stay where they
         were when the logo became type. -->
      <a
        href="/"
        aria-label={logo && "text" in logo ? `${logo.text}, home` : undefined}
        class="flex items-center text-lg font-bold {logo && 'text' in logo
          ? 'min-h-[46.17px] lg:min-h-[67.71px]'
          : ''}"
      >
        {#if logo && "text" in logo}
          <!-- Her name in the display face, in capitals by transform. The link
             is named "Julia Johnson, home" in her case: Chrome would put the
             transform's capitals into a name from content. The name still
             holds her visible words (WCAG 2.5.3). -->
          <span class="type-logo" data-wordmark>{logo.text}</span>
        {:else if logo}
          <img
            src={logo.url}
            alt="Home"
            class="nav-wordmark h-auto w-[150px] lg:w-[220px]"
            style={logo.maxWidth ? `max-width:${logo.maxWidth}` : undefined}
          />
        {:else}
          Logo
        {/if}
      </a>

      {#if items.length > 0}
        <!-- The tabs are set in capitals (Julia, 2026-12-08), by transform on the
           links that render. Like the logo, each is named in her own case:
           Chrome would put the transform's capitals into a name from content.
           Desktop: inline top items. An item with children is a disclosure —
           click toggles it (aria-expanded), and hover/focus-within also reveal it
           for pointer/keyboard-tab users. Keyed by index: nav labels/hrefs aren't
           unique (two "" heading hrefs or repeated labels would collide and Svelte
           throws each_key_duplicate at hydration). -->
        <ul class="hidden items-center gap-8 lg:flex">
          {#each items as item, i (i)}
            {#if item.children && item.children.length > 0}
              <li class="group relative">
                <button
                  type="button"
                  class="flex items-center gap-1"
                  aria-expanded={openDesktopIndex === i}
                  aria-controls="nav-dropdown-{i}"
                  onclick={() => (openDesktopIndex = openDesktopIndex === i ? null : i)}
                  onkeydown={(e) => {
                    if (e.key === "Escape") openDesktopIndex = null;
                  }}
                >
                  {item.label}
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
                <ul
                  id="nav-dropdown-{i}"
                  class="absolute top-full left-0 flex min-w-48 flex-col gap-1 bg-ground p-2 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
                  class:invisible={openDesktopIndex !== i}
                  class:opacity-0={openDesktopIndex !== i}
                >
                  {#each item.children as child, ci (ci)}
                    <li>
                      {#if child.href}
                        <a
                          href={child.href}
                          class="block px-3 py-2 hover:opacity-70 {CURRENT}"
                          aria-current={currentFor(child.href)}
                        >
                          {child.label}
                        </a>
                      {:else}
                        <span class="block px-3 py-2">{child.label}</span>
                      {/if}
                    </li>
                  {/each}
                </ul>
              </li>
            {:else if item.href}
              <li>
                <a
                  href={item.href}
                  class="type-nav {CURRENT}"
                  aria-label={item.label}
                  aria-current={currentFor(item.href)}
                >
                  {item.label}
                </a>
              </li>
            {:else}
              <li><span>{item.label}</span></li>
            {/if}
          {/each}
          <!-- Night and Day: the last item, in the bar from lg; the phone menu
             has its own below. -->
          <li class="-ml-2"><ThemeToggle /></li>
        </ul>

        {#if !isMenuOpen}
          <button
            bind:this={openButtonEl}
            type="button"
            class="group flex min-h-11 min-w-11 items-center justify-center lg:hidden"
            onclick={openMenu}
            aria-label="Open menu"
            aria-expanded={isMenuOpen}
            aria-controls={MENU_ID}
            {...pressProps("trigger")}
          >
            <span class={ICON_GLYPH}>
              <Menu size={24} />
            </span>
          </button>
        {/if}
      {/if}
    </div>
  </nav>
{/if}

{#if isMenuOpen}
  <!-- The open trigger above unmounts while the menu is open, so the element
       trapFocus captured is detached by close time — `restoreFocus` hands it
       the re-mounted trigger instead. -->
  {#if useNavLinks}
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      id={MENU_ID}
      class="fixed inset-0 z-50 flex h-dvh w-full flex-col items-center justify-center gap-8 bg-ground text-ink lg:hidden"
      transition:fade
      use:trapFocus={{
        onEscape: closeMenu,
        // Closed by a navigation: no restore. trapFocus falls back to the
        // trigger it captured at open, which has unmounted, so nothing moves
        // and focus stays where the reset above puts it.
        restoreFocus: () => (closedForNavigation ? null : openButtonEl),
      }}
    >
      <button
        type="button"
        class="menu-close group fixed right-5 flex min-h-11 md:right-8 min-w-11 items-center justify-center"
        onclick={closeMenu}
        aria-label="Close menu"
        aria-expanded={isMenuOpen}
        aria-controls={MENU_ID}
        {...pressProps("close")}
      >
        <span class={ICON_GLYPH}>
          <X size={24} />
        </span>
      </button>
      <!-- Says which page is on its way while it loads; aria-busy alone gave a
           screen reader nothing (julia-johnson#44 review, round 2). Inside the
           dialog: WebKit ignores live regions outside an aria-modal dialog that
           holds focus, so VoiceOver would not speak it (julia-johnson#144
           review). Only one of the two dialogs is ever rendered. A menu
           closed mid-load takes this with it; the route announcer speaks the
           new page on arrival. -->
      <p class="sr-only" role="status">{statusText}</p>

      {#each navLinks as link (link.href)}
        <a
          href={link.href}
          class="px-4 py-3 {pendingHref === null ? CURRENT : ''}{pendingClass(link.href, DIM_BODY)}"
          aria-current={currentFor(link.href)}
          onclick={closeForLink}
        >
          {link.text}
        </a>
      {/each}
      <ThemeToggle />
    </div>
  {:else}
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      id={MENU_ID}
      class="fixed inset-0 z-50 flex h-dvh w-full flex-col items-center menu-panel gap-4 overflow-y-auto bg-ground text-ink lg:hidden"
      transition:fade
      use:trapFocus={{
        onEscape: closeMenu,
        // Closed by a navigation: no restore. trapFocus falls back to the
        // trigger it captured at open, which has unmounted, so nothing moves
        // and focus stays where the reset above puts it.
        restoreFocus: () => (closedForNavigation ? null : openButtonEl),
      }}
    >
      <!-- Fixed, not absolute: in the menu's own scroller the Close moved left
           by the menu's scrollbar and scrolled away with the links (at 320×400
           with a 24px default, its bottom went to -38px; julia-johnson#52).
           Its top is .menu-close's, below. -->
      <button
        type="button"
        class="menu-close group fixed right-5 flex min-h-11 md:right-8 min-w-11 items-center justify-center"
        onclick={closeMenu}
        aria-label="Close menu"
        aria-expanded={isMenuOpen}
        aria-controls={MENU_ID}
        {...pressProps("close")}
      >
        <span class={ICON_GLYPH}>
          <X size={24} />
        </span>
      </button>
      <p class="sr-only" role="status">{statusText}</p>

      {#each items as item, i (i)}
        {#if item.children && item.children.length > 0}
          <!-- Mobile: a dropdown becomes an accordion — tap to expand its links. -->
          <div class="flex flex-col items-center gap-2">
            <button
              type="button"
              class="flex items-center gap-1 px-4 py-2"
              aria-expanded={openMobileIndex === i}
              onclick={() => (openMobileIndex = openMobileIndex === i ? null : i)}
            >
              {item.label}
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            {#if openMobileIndex === i}
              {#each item.children as child, ci (ci)}
                {#if child.href}
                  <a
                    href={child.href}
                    class="px-4 py-2 {pendingHref === null ? CURRENT : ''}{pendingClass(
                      child.href,
                      DIM_BODY,
                      ' opacity-80',
                    )}"
                    aria-current={currentFor(child.href)}
                    onclick={closeForLink}
                  >
                    {child.label}
                  </a>
                {:else}
                  <span class="px-4 py-2 opacity-80">{child.label}</span>
                {/if}
              {/each}
            {/if}
          </div>
        {:else if item.href}
          <a
            href={item.href}
            class="menu-item px-4 py-2 font-medium tracking-[0.02em] uppercase transition-opacity {pendingHref ===
            null
              ? CURRENT
              : ''}{pendingClass(item.href, DIM_LARGE)}"
            aria-label={item.label}
            aria-current={currentFor(item.href)}
            onclick={closeForLink}
          >
            {item.label}
          </a>
        {:else}
          <span class="px-4 py-3">{item.label}</span>
        {/if}
      {/each}
      <ThemeToggle class="mt-6" />
    </div>
  {/if}
{/if}

<style>
  /* Her name grows with the reader's default size as far as its row has room
     beside the menu button: "JULIA JOHNSON" is 7.76 to 8.02 times its size
     wide in capitals (Chromium rounds each glyph's advance to a whole pixel,
     measured from 14 to 40px), so its step is capped at the row (a container,
     above) less the 2.75rem button, over 8.1. The button is in rem too, so at
     320 wide a larger default made the name smaller, 16.9px at 32px (#139):
     it is never under the 24px a 16px default gives it there, and takes two
     lines where that does not fit, inside the row the button already sets. At
     a 16px default the cap is above her 24 to 28px at every width, so neither
     limit changes anything there. */
  [data-wordmark] {
    font-size: min(var(--logo-step), max(24px, calc((100cqi - 2.75rem) / 8.1)));
  }

  /* Windows contrast themes repaint the nav's ground with the theme's Canvas
     but leave an <img> as it is. The wordmark's ink is her black, so in a dark
     theme it drew black on black (reddoorla/julia-johnson#9). The footer's JJ
     mark has the mirror rule for a light theme. Chromium reports the theme's
     lightness as prefers-color-scheme. */
  @media (forced-colors: active) and (prefers-color-scheme: dark) {
    .nav-wordmark {
      filter: invert(1);
    }
  }

  /* The Close sits exactly over the Open it replaces, at any default size.
     The Open is centred in the bar's row: 0.75rem of padding, then the
     taller of the logo's 46.17px and the 2.75rem button. So the Close's top
     is the padding plus whatever the row is taller than the button by:
     13.085px at a 16px default (the 0.8125rem it had), 18px at 24px.
     0.8125rem alone put it 1.5px low at 24px, as the row does not scale
     the logo's px (julia-johnson#52). */
  .menu-close {
    top: calc(0.75rem + max(0px, 23.085px - 1.375rem));
  }

  /* The menu's top and bottom padding reaches just past the Close (its top,
     above, plus its 2.75rem): 57.1px at a 16px default, 84px at 24px, so the
     first item always clears it. It was py-20, 5rem, which at a 24px default
     is 120px a side: at 320×568 the menu held 606px in 568 and scrolled
     inside itself with a native scrollbar (julia-johnson#52). The column is
     centred, so equal padding moves nothing while the items fit: a 16px
     default looks as before wherever it fitted. The column is centred with
     `safe center` so an overflowing column starts at the top instead of above
     it (the 667×375 case, julia-johnson#144 round 1). The `@supports not`
     block is a guard for any browser that rejects `safe center`, which would
     otherwise fall back to `normal`, the top. Whether one exists is
     disputed: MDN lists Safari support from 17.6, but WebKit's parser at
     the Safari 16.4 and 17.5 tags accepts `safe` and lays it out as
     `center`, as Chrome did before 115 (julia-johnson#144 round 4). A
     second declaration in this rule would not do: the production minifier
     (lightningcss) keeps only the last of two (round 3). */
  .menu-panel {
    padding-block: calc(0.75rem + max(23.085px + 1.375rem, 2.75rem));
    justify-content: safe center;
    /* On a screen too short for the items (a phone on its side) the menu
       scrolls, in a thin bar of the theme's grey: a browser's own scrollbar
       inside the page is a defect (the operator, 2026-12-08; #151). */
    scrollbar-width: thin;
    scrollbar-color: var(--color-ink-muted) transparent;
  }
  @supports not (justify-content: safe center) {
    .menu-panel {
      justify-content: center;
    }
  }

  /* The phone menu's items are her 36px (text-4xl at a 16px default), but
     never wider than a narrow screen allows: at 320 wide with a reader's 24px
     default, 2.25rem was 54px and "PRODUCING" ran from -44px to 349px in a
     305px menu, its first letter cut off where a centred column cannot scroll
     back to it (julia-johnson#52). Floored at 36px, so a 16px default renders
     exactly as before at every width, and 9vw lets a larger default grow
     only as far as the screen has room: at 320 the word is 36px and fits. */
  .menu-item {
    font-size: min(2.25rem, max(36px, 9vw));
    line-height: calc(2.5 / 2.25);
  }
</style>
