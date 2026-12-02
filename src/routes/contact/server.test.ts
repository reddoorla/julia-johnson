import { afterEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ FORMS_INGEST_URL: "", FORMS_INGEST_TOKEN: "" }));
vi.mock("$app/env/private", () => env);
vi.mock("$lib/server/reply-copy", () => ({ replyCopyFor: async () => undefined }));

const { load } = await import("./+page.server");

afterEach(() => {
  env.FORMS_INGEST_URL = "";
  env.FORMS_INGEST_TOKEN = "";
});

describe("/contact load", () => {
  it("reports the ingest unconfigured while either variable is unset", () => {
    expect((load as () => { ingestConfigured: boolean })().ingestConfigured).toBe(false);
    env.FORMS_INGEST_URL = "https://example.com/api/forms/julia-johnson";
    expect((load as () => { ingestConfigured: boolean })().ingestConfigured).toBe(false);
    env.FORMS_INGEST_URL = "";
    env.FORMS_INGEST_TOKEN = "t";
    expect((load as () => { ingestConfigured: boolean })().ingestConfigured).toBe(false);
  });

  it("reports it configured when both are set", () => {
    env.FORMS_INGEST_URL = "https://example.com/api/forms/julia-johnson";
    env.FORMS_INGEST_TOKEN = "t";
    expect((load as () => { ingestConfigured: boolean })().ingestConfigured).toBe(true);
  });

  it("offers her email from the site config", () => {
    expect((load as () => { contactEmail: string })().contactEmail).toMatch(/@/);
  });
});
