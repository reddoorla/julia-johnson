// @vitest-environment node
// The measure behind the keep-JPEG list. A check that stopped seeing lost grain
// would pass every night, while her photos went smooth.
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { grainLoss } from "./check-photo-grain.mjs";

/** A grey wall, 360px square, with film grain of the given strength. */
const wall = (grain: number) =>
  sharp({
    create: {
      width: 360,
      height: 360,
      channels: 3,
      background: "#777",
      noise: { type: "gaussian", mean: 119, sigma: grain },
    },
  })
    .png()
    .toBuffer();

describe("grainLoss", () => {
  it("counts a wall whose grain was smoothed away", async () => {
    const lossless = await wall(6);
    const smoothed = await sharp(lossless).blur(3).png().toBuffer();
    expect(await grainLoss(lossless, lossless, smoothed)).toBeGreaterThan(0.9);
  });

  it("counts nothing when the candidate keeps the grain", async () => {
    const lossless = await wall(6);
    const light = await sharp(lossless).jpeg({ quality: 95 }).toBuffer();
    expect(await grainLoss(lossless, lossless, light)).toBe(0);
  });

  it("counts nothing on a wall that had no grain", async () => {
    const lossless = await wall(0.1);
    const smoothed = await sharp(lossless).blur(3).png().toBuffer();
    expect(await grainLoss(lossless, lossless, smoothed)).toBe(0);
  });
});
