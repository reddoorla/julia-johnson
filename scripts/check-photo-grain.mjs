// Finds the case-study photos AVIF harms, and fails when one is not on the
// keep-JPEG list ($lib/keep-jpeg). `pnpm check:photos`; nightly.yml runs it,
// so a photo she uploads is checked the night after it is published.
//
// It measures because looking failed: twice on #180 the crops somebody chose
// looked fine, and the wall in `adidab-05` had lost its grain. Fine detail (the
// photo minus a blur of itself) is averaged per 60px tile, as a share of the
// same tile in a lossless PNG. A tile is harmed when AVIF keeps 30 points less
// of it than the JPEG does; a photo is, when over 3% of its tiles are at any
// width the site serves it at. (At 4%, a sky and a red wall still looked softer
// at 2x.) A photo whose AVIFs weigh more than its JPEGs belongs on the list
// too: it would lose a little and save nothing.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import prismicConfig from "../prismic.config.json" with { type: "json" };
import { KEEP_JPEG, photoId } from "../src/lib/keep-jpeg.ts";
import { isParkedDoc } from "../src/lib/parked-pages.ts";
import { PHOTO_PARAMS } from "../src/lib/utils/image.ts";

/** The `widths` each call site gives PrismicImage: change them together. */
const HERO_AND_CARD_WIDTHS = [480, 640, 800, 960, 1200, 1280, 1920, 2560];
/** PhotoGrid's tiles, then its viewer. */
const PHOTO_GRID_WIDTHS = [320, 480, 800, 1200, 1600, 2400, 2000, 2880];
const TILE = 60;
/** Below this much detail (0 to 255) a tile is flat, with no grain to lose. */
const FLAT = 0.6;
const TILE_LOSS = 0.3;
const PHOTO_LOSS = 0.03;

/** Mean fine detail of each whole tile in an image. */
async function tiles(image) {
  const grey = sharp(image).flatten().greyscale();
  const [{ data, info }, blurred] = await Promise.all([
    grey.clone().raw().toBuffer({ resolveWithObject: true }),
    grey.clone().blur(2).raw().toBuffer(),
  ]);
  const columns = Math.floor(info.width / TILE);
  const rows = Math.floor(info.height / TILE);
  if (columns * rows === 0) throw new Error(`too small to measure: ${info.width}x${info.height}`);
  const sums = new Float64Array(columns * rows);
  for (let y = 0; y < rows * TILE; y++)
    for (let x = 0; x < columns * TILE; x++) {
      const at = (y * info.width + x) * info.channels;
      sums[Math.floor(y / TILE) * columns + Math.floor(x / TILE)] += Math.abs(
        data[at] - blurred[at],
      );
    }
  return sums.map((sum) => sum / TILE ** 2);
}

/** The share of tiles where `candidate` keeps far less grain than `today` does. */
export async function grainLoss(lossless, today, candidate) {
  const [reference, before, after] = await Promise.all([lossless, today, candidate].map(tiles));
  const kept = (tile, i) => Math.min(tile[i] / reference[i], 1.2);
  let harmed = 0;
  reference.forEach((detail, i) => {
    if (detail > FLAT && kept(before, i) - kept(after, i) > TILE_LOSS) harmed++;
  });
  return harmed / reference.length;
}

/** What the measurements ask for: the photos AVIF harms, and those not listed. */
export function verdict(found, listed) {
  const harmed = found.filter(({ loss, weight }) => loss > PHOTO_LOSS || weight > 1);
  return { harmed, missing: harmed.filter(({ id }) => !listed.has(id)) };
}

async function get(url, accept = "*/*") {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { accept },
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return { type: response.headers.get("content-type"), body: await response.arrayBuffer() };
    } catch (error) {
      if (attempt === 3) throw new Error(`${url}: ${error.message}`, { cause: error });
    }
  }
}

/** Every photo the case-study hero, the cards and PhotoGrid draw. */
async function photos() {
  const api = `https://${prismicConfig.repositoryName}.cdn.prismic.io/api/v2`;
  const { refs } = JSON.parse(Buffer.from((await get(api)).body));
  const ref = refs.find((r) => r.isMasterRef).ref;
  const drawn = new Map();
  const add = (image, widths) => {
    if (!image?.url) return;
    const id = photoId(image.url);
    const known = drawn.get(id)?.widths ?? [];
    drawn.set(id, { url: image.url.split("?")[0], widths: [...new Set([...known, ...widths])] });
  };
  for (let page = 1, pages = 1; page <= pages; page++) {
    const search = `${api}/documents/search?ref=${ref}&pageSize=100&page=${page}`;
    const found = JSON.parse(Buffer.from((await get(search)).body));
    pages = found.total_pages;
    for (const doc of found.results) {
      if (isParkedDoc(doc)) continue;
      const { type, data } = doc;
      if (type === "case_study") add(data.thumbnail, HERO_AND_CARD_WIDTHS);
      for (const slice of data.slices ?? [])
        if (slice.slice_type === "photo_grid")
          for (const { image } of slice.primary.photos ?? []) add(image, PHOTO_GRID_WIDTHS);
    }
  }
  return drawn;
}

async function measure({ url, widths }) {
  const avif = `auto=${PHOTO_PARAMS.auto.join(",")}&q=${PHOTO_PARAMS.q}`;
  let loss = 0;
  const bytes = { jpeg: 0, avif: 0 };
  for (const width of widths) {
    const [lossless, today, candidate] = await Promise.all([
      get(`${url}?width=${width}&fm=png`),
      get(`${url}?width=${width}`),
      get(`${url}?width=${width}&${avif}`, "image/avif,*/*"),
    ]);
    if (candidate.type !== "image/avif") throw new Error(`${url}: sent as ${candidate.type}`);
    loss = Math.max(loss, await grainLoss(lossless.body, today.body, candidate.body));
    bytes.jpeg += today.body.byteLength;
    bytes.avif += candidate.body.byteLength;
  }
  return { loss, weight: bytes.avif / bytes.jpeg };
}

async function main() {
  const queue = [...(await photos())];
  if (queue.length === 0) throw new Error("no photos found, so nothing was checked");
  const total = queue.length;
  const found = [];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let next; (next = queue.shift());) {
        const [id, photo] = next;
        found.push({ id, ...(await measure(photo)) });
      }
    }),
  );
  found.sort((a, b) => b.loss - a.loss);
  const percent = (share) => `${(share * 100).toFixed(1)}%`;
  const { harmed, missing } = verdict(found, KEEP_JPEG);
  const label = (photo) =>
    missing.includes(photo) ? "MISSING" : KEEP_JPEG.has(photo.id) ? "listed " : "fine   ";
  const line = (photo) =>
    `  ${label(photo)} ${photo.id}: grain lost in ${percent(photo.loss)} of tiles, AVIF weighs ${percent(photo.weight)} of the JPEG`;
  if (process.argv.includes("--all")) console.log(found.map(line).join("\n"));
  else console.log(harmed.map(line).join("\n"));
  console.log(
    `check-photo-grain: ${total} photos, ${harmed.length} harmed, ${missing.length} not listed`,
  );
  if (missing.length > 0) {
    console.error(
      "Add each MISSING photo to KEEP_JPEG in src/lib/keep-jpeg.ts, by PR into staging.",
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
