import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";

// The display face is one file behind one swap point (static/fonts/README.md),
// and several numbers in the CSS were measured from that file: the title caps,
// the cover mark's divisor and the footer mark's leading. Put another face in
// its place and the page still renders, in a face those numbers were not
// measured for. So the file must say which face it is, and it must be the one
// they were measured from: Inter Tight 900 (the operator, 12-07: "Inter Tight
// 900 replaces the display face everywhere").

/** A woff2's name table, decoded: nameID -> the Windows (3, 1) string. */
function woff2Names(path: string): Map<number, string> {
  const buf = readFileSync(path);
  expect(buf.toString("latin1", 0, 4)).toBe("wOF2");
  const numTables = buf.readUInt16BE(12);
  const compressedSize = buf.readUInt32BE(20);
  // The table directory: a flags byte (a known-tag index and a transform
  // version), an optional tag, then UIntBase128 lengths.
  const KNOWN = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post"];
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = buf[at++];
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
    throw new Error("UIntBase128 runs past five bytes");
  };
  const tables: { tag: string; length: number }[] = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[at++];
    const index = flags & 0x3f;
    const version = flags >> 6;
    let tag = KNOWN[index] ?? `#${index}`;
    if (index === 63) {
      tag = buf.toString("latin1", at, at + 4);
      at += 4;
    }
    const origLength = base128();
    const glyfOrLoca = tag === "glyf" || tag === "loca" || index === 10 || index === 11;
    const transformed = glyfOrLoca ? version === 0 : version !== 0;
    tables.push({ tag, length: transformed ? base128() : origLength });
  }
  // Every table, in directory order and unpadded, in one brotli stream.
  const data = brotliDecompressSync(buf.subarray(at, at + compressedSize));
  let offset = 0;
  for (const t of tables) {
    if (t.tag === "name") break;
    offset += t.length;
  }
  const name = data.subarray(offset);
  const count = name.readUInt16BE(2);
  const strings = name.readUInt16BE(4);
  const names = new Map<number, string>();
  for (let r = 0; r < count; r++) {
    const rec = 6 + r * 12;
    if (name.readUInt16BE(rec) !== 3 || name.readUInt16BE(rec + 2) !== 1) continue;
    const start = strings + name.readUInt16BE(rec + 10);
    const raw = Buffer.from(name.subarray(start, start + name.readUInt16BE(rec + 8)));
    names.set(name.readUInt16BE(rec + 6), raw.swap16().toString("utf16le"));
  }
  return names;
}

describe("the display face file", () => {
  const names = woff2Names("static/fonts/jj-display.woff2");

  it("is Inter Tight, the face the caps, the cover and the footer were measured from", () => {
    expect(names.get(1)).toBe("JJ Display Inter Tight");
  });

  it("is the Black (900) instance", () => {
    expect(names.get(2)).toBe("Black");
  });
});
