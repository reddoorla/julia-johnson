import { describe, it, expect, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/svelte";
import { tick } from "svelte";
import LiteYouTube from "./LiteYouTube.svelte";

afterEach(() => cleanup());

describe("LiteYouTube", () => {
  it("moves focus into the player when the poster is played", async () => {
    const { getByRole } = render(LiteYouTube, {
      id: "dQw4w9WgXcQ",
      title: "Fixture video",
    });
    await fireEvent.click(getByRole("button", { name: "Play video: Fixture video" }));
    await tick();
    expect(document.activeElement?.tagName).toBe("IFRAME");
  });
});
