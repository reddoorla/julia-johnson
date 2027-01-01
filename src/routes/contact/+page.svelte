<script lang="ts">
  import { tick } from "svelte";
  import { enhance } from "$app/forms";
  import Field from "$lib/components/Field.svelte";
  import TurnstileWidget from "$lib/components/TurnstileWidget.svelte";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  let name = $state("");
  let email = $state("");
  let phone = $state("");
  let message = $state("");
  let submitting = $state(false);
  let sendButton = $state<HTMLButtonElement | null>(null);

  const SEND_ERROR = "We couldn't send that. Check your connection and try again.";
  /** Set when a send ends in an error instead of the action's own answer (a
   *  dropped connection, a proxy's error page, a crash). Applying that result
   *  would swap the page, and the typed message with it, for the error page. */
  let sendError = $state("");
  // Gone while a send is in flight, so the same words are announced again.
  const error = $derived(submitting ? "" : sendError || form?.error);

  /** Focused when the confirmation replaces the form. Without this, focus is
   *  left on a submit button that no longer exists, which drops it to <body> —
   *  a keyboard or screen-reader user is then sitting at the top of the
   *  document with no idea the request went through. */
  let confirmationEl = $state<HTMLElement | null>(null);
  $effect(() => {
    if (form?.success) confirmationEl?.focus();
  });
</script>

<!--
  The starter's contact form (reddoorla/reddoor-starter src/routes/contact),
  restored for the design pass's ask 7 ("build a contact form instead of just
  email"). It forwards to the central dashboard ingest with createIngestAction:
  honeypot, a fill-timing screen (the package's MIN_FILL_MS), and Cloudflare Turnstile once
  PUBLIC_TURNSTILE_SITE_KEY is set. FORMS_INGEST_URL and FORMS_INGEST_TOKEN
  must be in the deployed site's env; until both are, `ingestConfigured` is
  false and the form is shown disabled under a note.

  The form sits on the page's own ground in both themes (Julia, 2026-12-10:
  "a bit more integrated into the page ... not the big white block around
  the contact form"); Field takes the theme's roles. The page is not a
  <main>: the layout's <main> wraps it.
-->
<div class="mx-auto max-w-2xl px-5 py-10 md:px-8 md:py-16">
  <h1 class="type-display" aria-label="Contact">Contact</h1>
  {#if data.contactEmail}
    <p class="mt-4 text-body text-ink-muted">
      Or email <a
        href={`mailto:${data.contactEmail}`}
        class="text-ink underline underline-offset-4 [overflow-wrap:anywhere] hover:text-ink-muted"
      >
        {data.contactEmail}
      </a>.
    </p>
  {/if}

  <!-- On the ground, not a panel: the page's color-scheme follows the theme,
       so an autofilled field is drawn dark on Night and light on Day, its text
       readable in both (the white panel's light scheme guarded the same). -->
  <div class="mt-8 md:mt-10">
    <!-- One-and-done: on success the form unmounts. -->
    {#if form?.success}
      <!-- tabindex=-1 so the effect above can move focus here; role=status
           announces it without stealing the reading position. -->
      <p bind:this={confirmationEl} role="status" tabindex="-1" class="text-body">
        Thanks — your message is on its way.
      </p>
    {:else}
      {#if !data.ingestConfigured}
        <!-- Positive evidence or nothing: the form cannot be shown as working
             while the ingest variables are unset (CLAUDE.md, "A pass needs
             positive evidence"). Present from load, so not a live region. -->
        <p class="mb-6 border-l-4 border-ink-muted pl-4 text-body" data-testid="form-unavailable">
          This form isn't taking messages yet. {#if data.contactEmail}Please email
            <a href={`mailto:${data.contactEmail}`} class="underline [overflow-wrap:anywhere]">
              {data.contactEmail}
            </a>
            instead.{/if}
        </p>
      {/if}
      <form
        method="POST"
        use:enhance={({ cancel }) => {
          // The button stays enabled while sending (a disabled button drops
          // keyboard focus to <body>), so a second submit is refused here.
          if (submitting) {
            cancel();
            return;
          }
          submitting = true;
          sendError = "";
          return async ({ result, update }) => {
            try {
              if (result.type === "error") sendError = SEND_ERROR;
              else await update();
            } finally {
              submitting = false;
            }
            // The refusal is drawn just above the button. With the button at
            // the screen's bottom edge (a thumb scrolls just far enough), it
            // would push the button off screen and cut the refusal
            // mid-sentence. "nearest" scrolls only as far as needed; the site's
            // reduced-motion rule makes it instant. Focus does not move: after
            // Enter in a field, the field may scroll out of view, which is
            // the price of showing the refusal.
            if (result.type === "failure" || result.type === "error") {
              await tick();
              sendButton?.scrollIntoView({ block: "nearest" });
            }
          };
        }}
      >
        <!-- Dimmed while it cannot send: a disabled form should look it.
             min-w-0: a fieldset's min-inline-size is min-content, so at a
             large browser font its inputs would push it past the panel. -->
        <fieldset disabled={!data.ingestConfigured} class="min-w-0 space-y-4 disabled:opacity-50">
          <legend class="sr-only">Send a message</legend>

          <!-- Anti-bot: per-request timing token + a hidden honeypot. -->
          <input type="hidden" name="ts" value={data.formTs} />
          <input
            type="text"
            name="bot-field"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
            class="hidden"
          />

          <Field name="name" label="Name" autocomplete="name" required bind:value={name} />
          <Field
            name="email"
            label="Email"
            type="email"
            autocomplete="email"
            required
            bind:value={email}
          />
          <Field name="phone" label="Phone" type="tel" autocomplete="tel" bind:value={phone} />
          <Field
            name="message"
            label="Message"
            type="textarea"
            maxlength={5000}
            required
            bind:value={message}
          />

          <!-- Dark until PUBLIC_TURNSTILE_SITE_KEY is set (the component gates
               itself). Inside the form so its hidden token input posts with it.
               Verification is central. -->
          <TurnstileWidget />
        </fieldset>

        <!-- Outside the dimmed fieldset: the button is disabled on its own
             while the form cannot send. (The privacy line that sat here was
             removed at the operator's word; the footer links the policy.) While sending it stays focusable (aria-disabled, not
             disabled, so focus is not dropped to <body> if the send fails),
             keeps label and ground at full strength and says so (aria-busy, a
             wait cursor). It is the page's ink with ground text: white on
             Night, black on Day. The site's focus ring takes the text colour,
             which here would be the button's own ground, so it draws its ring
             in ink, offset clear of the button. -->
        <div class="mt-4 space-y-4">
          <!-- Next to the button, where focus stays after a failed send, so the
               refusal is on screen (at the top of the panel it was scrolled
               out of view on a short phone), and outside the dimmed fieldset
               so it is never drawn at half strength. -->
          {#if error}
            <p
              role="alert"
              class="border-l-4 border-(--error-ink) pl-4 text-body text-(--error-ink)"
            >
              {error}
            </p>
          {/if}
          <button
            bind:this={sendButton}
            type="submit"
            disabled={!data.ingestConfigured}
            aria-disabled={submitting ? "true" : undefined}
            aria-busy={submitting}
            class="bump bg-ink px-5 py-3 font-body text-ui text-ground focus-visible:outline-ink aria-busy:cursor-wait {data.ingestConfigured
              ? ''
              : 'opacity-50'}"
          >
            {submitting ? "Sending…" : "Send message"}
          </button>
        </div>
      </form>
    {/if}
  </div>
</div>
