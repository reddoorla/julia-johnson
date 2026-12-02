import { describe, expect, it, vi } from "vitest";
import { crossFadePageSwap, type SwapNavigation } from "./pageSwap";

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
 *  after the outgoing snapshot, and reports when the update has settled. */
function fakeStart() {
  const settled: Promise<void>[] = [];
  const start = vi.fn((update: () => Promise<void>) => {
    settled.push(Promise.resolve().then(update));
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
});
