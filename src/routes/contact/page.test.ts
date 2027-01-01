import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, act } from "@testing-library/svelte";

type Settle = (opts: { result: { type: string }; update: () => Promise<void> }) => Promise<void>;
const failure = { type: "failure" };
const success = { type: "success" };
const dropped = { type: "error" };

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

// jsdom has no layout, so no scrollIntoView; a failed send calls it.
HTMLElement.prototype.scrollIntoView ??= () => {};

const { default: ContactPage } = await import("./+page.svelte");

const props = (form: unknown = null, ingestConfigured = true) =>
  ({
    data: { formTs: 1_700_000_000_000, ingestConfigured, contactEmail: "julia@example.com" },
    form,
  }) as never;

afterEach(() => cleanup());

describe("the contact page's submit button", () => {
  it("sends once, is busy while sending, and stays enabled", async () => {
    // aria-busy so the state change reaches a screen reader instead of only
    // the accessible name silently mutating to "Sending…". The button stays
    // enabled (aria-disabled, never disabled): in a browser, disabling a
    // focused button drops keyboard focus to <body>, and a failed send would
    // leave it there. jsdom does not drop focus, so `:disabled` is the check
    // here; real focus is a browser matter.
    const { container } = render(ContactPage, props());
    const button = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(button.getAttribute("aria-busy")).toBe("false");
    expect(button.matches(":disabled")).toBe(false);
    // The first send must go through: a form that cancels every send would
    // otherwise sit at "Sending…" for good.
    const first = vi.fn();
    let settle!: Settle;
    await act(() => {
      settle = enhanced.submit!({ cancel: first }) as Settle;
    });
    expect(first).not.toHaveBeenCalled();
    expect(typeof settle).toBe("function");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.matches(":disabled")).toBe(false);

    // A second click while the request is in flight is cancelled.
    const inFlight = vi.fn();
    await act(() => {
      enhanced.submit!({ cancel: inFlight });
    });
    expect(inFlight).toHaveBeenCalledOnce();

    // The response is in, and update() is applying it but has not returned:
    // the button must still be busy, and a click now is cancelled too, so
    // the message is sent once.
    let respond!: () => void;
    let settled!: Promise<void>;
    await act(() => {
      settled = settle({
        result: failure,
        update: () => new Promise<void>((resolve) => (respond = resolve)),
      });
    });
    expect(button.getAttribute("aria-busy")).toBe("true");
    const cancel = vi.fn();
    await act(() => {
      enhanced.submit!({ cancel });
    });
    expect(cancel).toHaveBeenCalledOnce();

    // An error response keeps the form mounted; the button must not stay dead.
    await act(async () => {
      respond();
      await settled;
    });
    expect(button.getAttribute("aria-busy")).toBe("false");
    expect(button.getAttribute("aria-disabled")).toBeNull();
  });

  it("comes back even if settling throws, and lets the error through", async () => {
    const { container } = render(ContactPage, props());
    const button = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    let settle!: Settle;
    await act(() => {
      settle = enhanced.submit!({ cancel: () => {} }) as Settle;
    });
    // Not swallowed: SvelteKit's own handling must still see the error.
    await act(async () => {
      await expect(
        settle({
          result: failure,
          update: async () => {
            throw new Error("boom");
          },
        }),
      ).rejects.toThrow("boom");
    });
    expect(button.getAttribute("aria-busy")).toBe("false");
    // And the next send is not refused as a duplicate.
    const cancel = vi.fn();
    await act(() => {
      enhanced.submit!({ cancel });
    });
    expect(cancel).not.toHaveBeenCalled();
  });

  // A failed send draws the refusal just above the button. With the button at
  // the screen's bottom edge that pushes it, focused, off screen (review round
  // 3); the page scrolls it back. Where it lands is a browser matter
  // (tests/interaction/contact-reflow.spec.ts); this pins that it is asked.
  it("brings the button back into view after a failed send, and only then", async () => {
    const scroll = vi.fn();
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = scroll;
    try {
      const { container } = render(ContactPage, props());
      const button = container.querySelector('button[type="submit"]') as HTMLButtonElement;
      for (const [result, calls] of [
        [success, 0],
        [failure, 1],
        [dropped, 1],
      ] as const) {
        scroll.mockClear();
        let settle!: Settle;
        await act(() => {
          settle = enhanced.submit!({ cancel: () => {} }) as Settle;
        });
        await act(() => settle({ result, update: async () => {} }));
        expect(scroll).toHaveBeenCalledTimes(calls);
        if (calls) {
          expect(scroll.mock.contexts[0]).toBe(button);
          expect(scroll).toHaveBeenCalledWith({ block: "nearest" });
        }
      }
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });
});

describe("a send that never reached the site", () => {
  // Kit reports a dropped connection, or a proxy's own 502 page, as `error`.
  // Applying one replaces the page, and what was typed, with the error page.
  it("keeps the page and the typed message, says so, and says so again next time", async () => {
    const { container, queryByRole } = render(ContactPage, props({ error: "It broke." }));
    const message = container.querySelector<HTMLTextAreaElement>('[name="message"]')!;
    message.value = "Hello";
    message.dispatchEvent(new Event("input"));
    const update = vi.fn(async () => {});
    for (let i = 0; i < 2; i++) {
      let settle!: Settle;
      await act(() => {
        settle = enhanced.submit!({ cancel: () => {} }) as Settle;
      });
      expect(queryByRole("alert"), "an old failure is gone during a retry").toBeNull();
      await act(() => settle({ result: dropped, update }));
      expect(queryByRole("alert")?.textContent).toMatch(/couldn't send/i);
    }
    expect(update).not.toHaveBeenCalled();
    expect(message.value).toBe("Hello");

    // A refusal after it is applied, and shows its own words.
    const settle = enhanced.submit!({ cancel: () => {} }) as Settle;
    await act(() => settle({ result: failure, update }));
    expect(update).toHaveBeenCalledOnce();
    expect(queryByRole("alert")?.textContent).toContain("It broke.");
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

describe("the contact form's privacy line", () => {
  // Removed at the operator's word (2026-12-02); the footer links the policy.
  it("is not in the form", () => {
    const { container } = render(ContactPage, props());
    expect(container.querySelector("[data-testid='privacy-notice']")).toBeNull();
    expect(container.querySelector('form a[href="/privacy"]')).toBeNull();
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

  it("shows a refused send at full strength, after every field and just before the button, outside the dimmed fieldset", () => {
    for (const configured of [true, false]) {
      const { getByRole } = render(ContactPage, props({ error: "Refused." }, configured));
      const alert = getByRole("alert");
      expect(alert.textContent?.trim()).toBe("Refused.");
      expect(alert.closest("fieldset")).toBeNull();
      // By the button, after every field: focus stays on the button after a
      // failed send, so the refusal must not sit above the fields, off a
      // short phone's screen.
      const fields = [...document.querySelectorAll("form input:not([type=hidden]), form textarea")];
      const button = document.querySelector('button[type="submit"]')!;
      for (const f of fields)
        expect(f.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(alert.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
