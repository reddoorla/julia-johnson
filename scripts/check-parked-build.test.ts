// scripts/check-parked-build.mjs fails the build when a parked page
// ($lib/parked-pages) was prerendered as a static file, which Netlify would
// serve as a 200 before the function's 301 (reddoorla/julia-johnson#100, #101).
// Nothing else guards the check itself: a later edit that makes it pass
// everything would keep builds green while a parked address answers 200.
//
// Spawned as a real `node` run against a temp dir, because the script's verdict
// is its exit code.
import { afterEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PARKED_PAGE_UIDS } from "../src/lib/parked-pages";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const script = join(repoRoot, "scripts", "check-parked-build.mjs");
// The first parked uid (Nairobi's, since 2026-12-08); un-parking it all ends
// the check and this test with it (see $lib/parked-pages).
const [uid] = PARKED_PAGE_UIDS;
const Uid = uid.charAt(0).toUpperCase() + uid.slice(1);

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A temp dir shaped like `build/`: with SvelteKit's version file unless told otherwise. */
function buildDir({ version = true }: { version?: boolean } = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "parked-build-"));
  dirs.push(dir);
  if (version) {
    mkdirSync(join(dir, "_app"));
    writeFileSync(join(dir, "_app", "version.json"), '{"version":"test"}');
  }
  writeFileSync(join(dir, "index.html"), "<!doctype html>");
  mkdirSync(join(dir, "about"));
  writeFileSync(join(dir, "about.html"), "<!doctype html>");
  return dir;
}

const check = (dir: string) =>
  spawnSync(process.execPath, [script, dir], { cwd: repoRoot, encoding: "utf-8" });

describe("check-parked-build", () => {
  it("passes a build with no parked page in it", () => {
    const r = check(buildDir());
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
  });

  it("fails a build that wrote <uid>.html", () => {
    const dir = buildDir();
    writeFileSync(join(dir, `${uid}.html`), "<!doctype html>");
    const r = check(dir);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`${uid}.html`);
  });

  it("fails a build that wrote a <uid>/ directory", () => {
    const dir = buildDir();
    mkdirSync(join(dir, uid));
    const r = check(dir);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(join(dir, uid));
  });

  it("fails a build that wrote the parked page in another case", () => {
    const dir = buildDir();
    writeFileSync(join(dir, `${Uid}.html`), "<!doctype html>");
    const r = check(dir);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`${Uid}.html`);
  });

  it("fails a directory that is not a build's output, rather than trust an absence", () => {
    const r = check(buildDir({ version: false }));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("not the build output");
  });
});
