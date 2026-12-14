import { afterEach, describe, expect, it, vi } from "vitest";
import {
  crossFadePageSwap,
  letTapsThrough,
  type SwapNavigation,
  type SwapTransition,
} from "./pageSwap";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

function nav(overrides: Partial<SwapNavigation> = {}): SwapNavigation {
  return {
    type: "link",
    willUnload: false,
    from: { url: new URL("https://example.com/") },
    to: { url: new URL("https://example.com/about"), route: { id: "/about" } },
    complete: Promise.resolve(),
    ...overrides,
  };
}

/** A startViewTransition stand-in that runs the update the way the browser does:
 *  after the outgoing snapshot. Its promises settle with the update, as a real
 *  ViewTransition's do, so a rejected update rejects them too. */
function fakeStart() {
  const settled: Promise<void>[] = [];
  const start = vi.fn((update: () => Promise<void>): SwapTransition => {
    const done = Promise.resolve().then(update);
    settled.push(done);
    return {
      ready: done,
      updateCallbackDone: done,
      finished: done,
      skipTransition: vi.fn(),
    };
  });
  return { start, settled };
}

describe("crossFadePageSwap", () => {
  it("starts a view transition for a page-to-page link, and lets the navigation go on once it has", async () => {
    const { start } = fakeStart();
    const result = crossFadePageSwap(nav(), { startViewTransition: start, reducedMotion: false });
    expect(start).toHaveBeenCalledTimes(1);
    await expect(result).resolves.toBeUndefined();
  });

  it("does not finish the update until the navigation is complete, so the incoming snapshot has the new page and its scroll", async () => {
    const { start, settled } = fakeStart();
    const complete = deferred();
    void crossFadePageSwap(nav({ complete: complete.promise }), {
      startViewTransition: start,
      reducedMotion: false,
    });
    let done = false;
    void settled[0]!.then(() => (done = true));
    await new Promise((r) => setTimeout(r, 0));
    expect(done).toBe(false);
    complete.resolve();
    await settled[0];
    expect(done).toBe(true);
  });

  it("does nothing under reduced motion: the swap is instant", () => {
    const { start } = fakeStart();
    expect(
      crossFadePageSwap(nav(), { startViewTransition: start, reducedMotion: true }),
    ).toBeUndefined();
    expect(start).not.toHaveBeenCalled();
  });

  it("does nothing on back or forward", () => {
    const { start } = fakeStart();
    expect(
      crossFadePageSwap(nav({ type: "popstate" }), {
        startViewTransition: start,
        reducedMotion: false,
      }),
    ).toBeUndefined();
    expect(start).not.toHaveBeenCalled();
  });

  it("does nothing for a hash or query change on the same page", () => {
    const { start } = fakeStart();
    const sameRoute = nav({
      to: { url: new URL("https://example.com/#credits"), route: { id: "/" } },
    });
    expect(
      crossFadePageSwap(sameRoute, { startViewTransition: start, reducedMotion: false }),
    ).toBeUndefined();
    expect(start).not.toHaveBeenCalled();
  });

  it("lets the navigation through untouched where the browser has no view transitions", () => {
    expect(
      crossFadePageSwap(nav(), { startViewTransition: undefined, reducedMotion: false }),
    ).toBeUndefined();
  });

  it("survives a navigation superseded mid-swap: no rejection escapes", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandled);
    try {
      const { start, settled } = fakeStart();
      const aborted = Promise.reject(new Error("navigation aborted"));
      void crossFadePageSwap(nav({ complete: aborted }), {
        startViewTransition: start,
        reducedMotion: false,
      });
      await expect(settled[0]).resolves.toBeUndefined();
      await new Promise((r) => setTimeout(r, 10));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });

  it("over a modal, marks the root for a whole-screen fade, and clears it after", async () => {
    const { start, settled } = fakeStart();
    const root = document.createElement("html");
    void crossFadePageSwap(nav(), {
      startViewTransition: start,
      reducedMotion: false,
      wholeScreen: true,
      root,
    });
    expect(root.getAttribute("data-swap")).toBe("whole");
    await settled[0];
    await new Promise((r) => setTimeout(r, 0));
    expect(root.hasAttribute("data-swap")).toBe(false);
  });

  it("leaves the root alone for an ordinary swap, so the nav is held", () => {
    const { start } = fakeStart();
    const root = document.createElement("html");
    void crossFadePageSwap(nav(), { startViewTransition: start, reducedMotion: false, root });
    expect(root.hasAttribute("data-swap")).toBe(false);
  });

  it("catches the transition's own promises when they reject apart from the update", async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on("unhandledRejection", onUnhandled);
    try {
      // skipTransition() before the snapshots rejects `ready` with an AbortError
      // while the update itself goes on fine.
      const aborted = () => Promise.reject(new DOMException("skipped", "AbortError"));
      const start = vi.fn((update: () => Promise<void>): SwapTransition => ({
        ready: aborted(),
        updateCallbackDone: Promise.resolve().then(update),
        finished: aborted(),
        skipTransition: vi.fn(),
      }));
      void crossFadePageSwap(nav(), { startViewTransition: start, reducedMotion: false });
      await new Promise((r) => setTimeout(r, 10));
      expect(unhandled).toEqual([]);
    } finally {
      process.off("unhandledRejection", onUnhandled);
    }
  });
});

describe("letTapsThrough", () => {
  /** A page with a held nav (one link) over 0–100 × 0–50, and a running swap. */
  function setUp() {
    document.body.innerHTML =
      '<nav data-swap-keep="nav"><a href="/contact">Contact</a></nav><main><a href="/x">X</a></main>';
    const nav = document.querySelector("nav")!;
    const link = nav.querySelector("a")!;
    nav.getBoundingClientRect = () => ({ left: 0, right: 100, top: 0, bottom: 50 }) as DOMRect;
    // While the swap runs the browser hit-tests the screen as <html>; once
    // skipped, the point resolves to what is under it.
    document.elementFromPoint = (x: number, y: number) =>
      x <= 100 && y <= 50 ? link : document.querySelector("main a");
    const clicked = vi.fn((e: Event) => e.preventDefault());
    link.addEventListener("click", clicked);
    const contentClicked = vi.fn((e: Event) => e.preventDefault());
    document.querySelector("main a")!.addEventListener("click", contentClicked);
    let finish!: () => void;
    const finished = new Promise<void>((r) => (finish = r));
    const transition: SwapTransition = {
      ready: Promise.resolve(),
      updateCallbackDone: Promise.resolve(),
      finished,
      skipTransition: vi.fn(() => finish()),
    };
    letTapsThrough(transition);
    settle.push(finish);
    const root = document.documentElement;
    const press = (init: MouseEventInit) => {
      window.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, ...init }));
    };
    const release = (init: MouseEventInit) => {
      window.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, ...init }));
      root.dispatchEvent(new MouseEvent("click", { bubbles: true, ...init }));
    };
    return { transition, clicked, contentClicked, press, release, finish };
  }
  const tick = () => new Promise((r) => setTimeout(r, 0));

  // Settle every case's transition, so no case's listeners outlive it and
  // hand a later case's click on.
  const settle: (() => void)[] = [];
  afterEach(() => {
    for (const finish of settle.splice(0)) finish();
    document.documentElement.removeAttribute("data-swap");
  });

  it("a plain press on the held nav ends the swap and its click reaches the nav link", async () => {
    const { transition, clicked, press, release } = setUp();
    press({ clientX: 50, clientY: 20, button: 0 });
    expect(transition.skipTransition).toHaveBeenCalled();
    await tick();
    release({ clientX: 50, clientY: 20, button: 0 });
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it("leaves a press on the content alone: it would land on the unseen incoming page", async () => {
    const { transition, clicked, press, release } = setUp();
    press({ clientX: 50, clientY: 300, button: 0 });
    release({ clientX: 50, clientY: 300, button: 0 });
    expect(transition.skipTransition).not.toHaveBeenCalled();
    expect(clicked).not.toHaveBeenCalled();
  });

  it("leaves a modified press alone, so Ctrl or Shift still means a new tab", () => {
    const { transition, clicked, press, release } = setUp();
    press({ clientX: 50, clientY: 20, button: 0, ctrlKey: true });
    release({ clientX: 50, clientY: 20, button: 0, ctrlKey: true });
    expect(transition.skipTransition).not.toHaveBeenCalled();
    expect(clicked).not.toHaveBeenCalled();
  });

  it("leaves everything alone in a whole-screen swap", () => {
    document.documentElement.setAttribute("data-swap", "whole");
    const { transition, clicked, press, release } = setUp();
    press({ clientX: 50, clientY: 20, button: 0 });
    release({ clientX: 50, clientY: 20, button: 0 });
    expect(transition.skipTransition).not.toHaveBeenCalled();
    expect(clicked).not.toHaveBeenCalled();
  });

  // A press that starts on the held nav and is dragged onto the content before
  // release: the click still arrives on <html>, and its point now resolves to
  // a link of the incoming page the visitor cannot see yet. Only a control
  // inside the held nav is handed the click (julia-johnson#53).
  it("hands a press dragged off the nav to nothing on the unseen incoming page", async () => {
    const { clicked, contentClicked, press, release } = setUp();
    press({ clientX: 50, clientY: 20, button: 0 });
    await tick();
    release({ clientX: 50, clientY: 300, button: 0 });
    expect(contentClicked).not.toHaveBeenCalled();
    expect(clicked).not.toHaveBeenCalled();
  });

  it("hands on a press held long after the swap has settled", async () => {
    const { clicked, press, release } = setUp();
    press({ clientX: 50, clientY: 20, button: 0 });
    await new Promise((r) => setTimeout(r, 1500));
    release({ clientX: 50, clientY: 20, button: 0 });
    expect(clicked).toHaveBeenCalledTimes(1);
  });
});
