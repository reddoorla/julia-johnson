<script lang="ts">
  import { tick } from "svelte";
  import { enhance } from "$app/forms";
  import Field from "$lib/components/Field.svelte";
  import TurnstileWidget from "$lib/components/TurnstileWidget.svelte";
  import PrivacyNotice from "$lib/components/PrivacyNotice.svelte";
  import type { ActionData, PageData } from "./$types";

  let { data, form }: { data: PageData; form: ActionData } = $props();

  let name = $state("");
  let email = $state("");
  let phone = $state("");
  let message = $state("");
  let submitting = $state(false);
  let sendButton = $state<HTMLButtonElement | null>(null);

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

  Her page is black; the form sits on a white panel, the reel's white frame
  again, so the shared Field and PrivacyNotice keep the contrast they were
  drawn for. The page is not a <main>: the layout's <main> wraps it.
-->
<div class="mx-auto max-w-2xl px-5 py-10 md:px-8 md:py-16">
  <h1 class="font-heading text-title-sm sm:text-title">Contact</h1>
  {#if data.contactEmail}
    <p class="mt-4 text-body text-ink-muted">
      Or email <a
        href={`mailto:${data.contactEmail}`}
        class="text-ink underline underline-offset-4 [overflow-wrap:anywhere] hover:text-link"
      >
        {data.contactEmail}
      </a>.
    </p>
  {/if}

  <!-- A white panel in both themes, so its controls are drawn light:
       under Night's `color-scheme: dark` an autofilled field would take
       white text on a pale blue (about 1.9:1, round 1). -->
  <div class="mt-8 border border-line bg-white p-5 text-black [color-scheme:light] md:p-8">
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
        <p class="mb-6 border-l-4 border-coat pl-4 text-body" data-testid="form-unavailable">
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
          return async ({ result, update }) => {
            try {
              await update();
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
            if (result.type === "failure") {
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

        <!-- Outside the dimmed fieldset: the notice's link stays at full
             contrast, and the button is disabled on its own while the form
             cannot send. While sending it stays focusable (aria-disabled, not
             disabled, so focus is not dropped to <body> if the send fails),
             keeps label and ground at full strength and says so (aria-busy, a
             wait cursor). The site's focus ring takes the text colour, white
             here on a white panel, so the button draws its own in black. -->
        <div class="mt-4 space-y-4">
          <PrivacyNotice />
          <!-- Next to the button, where focus stays after a failed send, so the
               refusal is on screen (at the top of the panel it was scrolled
               out of view on a short phone), and outside the dimmed fieldset
               so it is never drawn at half strength. -->
          {#if form?.error}
            <p role="alert" class="border-l-4 border-red-700 pl-4 text-body text-red-800">
              {form.error}
            </p>
          {/if}
          <button
            bind:this={sendButton}
            type="submit"
            disabled={!data.ingestConfigured}
            aria-disabled={submitting ? "true" : undefined}
            aria-busy={submitting}
            class="bump bg-black px-5 py-3 font-body text-ui text-white focus-visible:outline-black aria-busy:cursor-wait {data.ingestConfigured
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
