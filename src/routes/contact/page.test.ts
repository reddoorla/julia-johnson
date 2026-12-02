import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, act } from "@testing-library/svelte";

type Settle = (opts: { update: () => Promise<void> }) => Promise<void>;

// `use:enhance`'s submit callback is captured so a case can drive the page
// through its sending state without a network.
type Submit = (opts: { cancel: () => void }) => Settle | void;
const enhanced = vi.hoisted(() => ({ submit: undefined as undefined | Submit }));
vi.mock("$app/forms", () => ({
  enhance: (_form: HTMLFormElement, submit: Submit) => {
    enhanced.submit = submit;
    return { destroy() {} };
  },
}));
// No sitekey → TurnstileWidget renders nothing, as in dev and in CI.
vi.mock("$app/env/public", () => ({ PUBLIC_TURNSTILE_SITE_KEY: undefined }));

const { default: ContactPage } = await import("./+page.svelte");

const props = (form: unknown = null, ingestConfigured = true) =>
  ({
    data: { formTs: 1_700_000_000_000, ingestConfigured, contactEmail: "julia@example.com" },
    form,
  }) as never;

afterEach(() => cleanup());

describe("the contact page's submit button", () => {
  it("is busy while sending, refuses a second send, and keeps focus", async () => {
    // aria-busy so the state change reaches a screen reader instead of only
    // the accessible name silently mutating to "Sending…". The button stays
    // focusable (aria-disabled, never disabled): disabling a focused button
    // drops keyboard focus to <body>, and a failed send would leave it there.
    const { container } = render(ContactPage, props());
    const button = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.getAttribute("aria-busy")).toBe("false");
    expect(button.matches(":disabled")).toBe(false);
    button.focus();

    let settle!: Settle;
    await act(() => {
      settle = enhanced.submit!({ cancel: () => {} }) as Settle;
    });
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.matches(":disabled")).toBe(false);
    expect(document.activeElement).toBe(button);

    // A second click while sending is cancelled, so the message is sent once.
    const cancel = vi.fn();
    await act(() => {
      enhanced.submit!({ cancel });
    });
    expect(cancel).toHaveBeenCalledOnce();

    // An error response keeps the form mounted; the button must not stay dead.
    await act(() => settle({ update: async () => {} }));
    expect(button.getAttribute("aria-busy")).toBe("false");
    expect(button.getAttribute("aria-disabled")).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});

describe("the contact page's confirmation", () => {
  // On success the form unmounts, which leaves focus on a submit button that no
  // longer exists — focus falls to <body> and a keyboard or screen-reader user
  // is dropped at the top of the document with no idea it went through.
  it("takes focus when it replaces the form", async () => {
    const { container } = render(ContactPage, props({ success: true }));
    const status = container.querySelector('[role="status"]') as HTMLElement;
    expect(status).not.toBeNull();
    expect(status.getAttribute("tabindex")).toBe("-1");
    await vi.waitFor(() => expect(document.activeElement).toBe(status));
  });
});

describe("the contact form's privacy notice", () => {
  it("sits inside the form and links to the privacy page", () => {
    const { container } = render(ContactPage, props());
    const link = container.querySelector("form [data-testid='privacy-notice'] a");
    expect(link?.getAttribute("href")).toBe("/privacy");
  });
});

describe("the contact page before the ingest variables are set", () => {
  // Staging has no FORMS_INGEST_URL/TOKEN until the operator sets them: the
  // form must not look like it takes messages it would refuse.
  it("says the form is not taking messages, offers the email, and disables every control", () => {
    const { container, getByTestId } = render(ContactPage, props(null, false));
    expect(getByTestId("form-unavailable").textContent?.replace(/\s+/g, " ").trim()).toBe(
      "This form isn't taking messages yet. Please email julia@example.com instead.",
    );
    expect(getByTestId("form-unavailable").querySelector("a")?.getAttribute("href")).toBe(
      "mailto:julia@example.com",
    );
    const controls = [
      ...container.querySelectorAll("form input:not([type=hidden]), form textarea, form button"),
    ];
    expect(controls.length).toBeGreaterThan(0);
    for (const c of controls) expect((c as HTMLInputElement).matches(":disabled")).toBe(true);
  });

  it("is a working form once they are", () => {
    const { container, queryByTestId } = render(ContactPage, props(null, true));
    expect(queryByTestId("form-unavailable")).toBeNull();
    // Every control, not only the button: the button sits outside the
    // fieldset, so an always-disabled fieldset would leave it enabled alone.
    const controls = [
      ...container.querySelectorAll("form input:not([type=hidden]), form textarea, form button"),
    ];
    expect(controls.length).toBeGreaterThan(1);
    for (const c of controls) expect((c as HTMLInputElement).matches(":disabled")).toBe(false);
  });

  it("shows a refused send at full strength, outside the dimmed fieldset", () => {
    for (const configured of [true, false]) {
      const { getByRole } = render(ContactPage, props({ error: "Refused." }, configured));
      const alert = getByRole("alert");
      expect(alert.textContent?.trim()).toBe("Refused.");
      expect(alert.closest("fieldset")).toBeNull();
      cleanup();
    }
  });

  it("keeps the mailto as a secondary link either way", () => {
    for (const configured of [true, false]) {
      const { container } = render(ContactPage, props(null, configured));
      const links = [...container.querySelectorAll('a[href="mailto:julia@example.com"]')];
      expect(
        links.some((a) => !a.closest("form") && !a.closest("[data-testid=form-unavailable]")),
      ).toBe(true);
      cleanup();
    }
  });
});
