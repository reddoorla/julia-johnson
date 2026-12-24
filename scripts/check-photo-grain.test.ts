// @vitest-environment node
// The measure behind the keep-JPEG list. A check that stopped seeing lost grain
// would pass every night, while her photos went smooth.
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { photoId } from "../src/lib/keep-jpeg";
import { grainLoss, verdict } from "./check-photo-grain.mjs";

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

  it("counts a wall that lost about half its grain", async () => {
    const lossless = await wall(6);
    const softened = await sharp(lossless).blur(0.6).png().toBuffer();
    expect(await grainLoss(lossless, lossless, softened)).toBeGreaterThan(0.9);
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

describe("verdict", () => {
  const listed = new Set(["listed.jpg"]);
  const ask = (id: string, loss: number, weight = 0.6) =>
    verdict([{ id, loss, weight }], listed).missing.length;

  it("asks for a photo that loses grain, or that AVIF makes heavier", () => {
    expect(ask("new.jpg", 0.1)).toBe(1);
    expect(ask("new.jpg", 0, 1.1)).toBe(1);
  });

  it("does not ask for a photo that is listed, or that AVIF does not harm", () => {
    expect(ask("listed.jpg", 0.1)).toBe(0);
    expect(ask("new.jpg", 0)).toBe(0);
  });
});

it("photoId reads the same name with or without a query string", () => {
  const url = "https://images.prismic.io/julia-johnson/abc_wall.jpg";
  expect(photoId(url)).toBe("abc_wall.jpg");
  expect(photoId(`${url}?auto=compress,format&rect=0,0,10,10`)).toBe("abc_wall.jpg");
});
