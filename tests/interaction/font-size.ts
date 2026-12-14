import { test, type Page } from "@playwright/test";

/** A reader's larger default font size. A root style would move rem but not
 *  the rem media queries, which read the browser's default, so the default
 *  itself is set, through Chromium's DevTools protocol: the standard and
 *  fixed faces both. Call before `page.goto`. */
export async function withDefaultFontSize(page: Page, browserName: string, size: number) {
  test.skip(browserName !== "chromium", "sets the default font size through CDP");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.enable");
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: size, fixed: size } });
}
