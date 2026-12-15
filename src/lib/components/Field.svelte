<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";

  type FieldType = "text" | "email" | "tel" | "url" | "password" | "number" | "search" | "textarea";

  interface Props {
    name: string;
    label: string;
    type?: FieldType;
    value?: string;
    description?: string;
    error?: string;
    required?: boolean;
    autocomplete?: HTMLInputAttributes["autocomplete"];
    placeholder?: string;
    minlength?: number;
    maxlength?: number;
    pattern?: string;
    inputmode?: HTMLInputAttributes["inputmode"];
    rows?: number;
    /** Marks this control as the one a containing dialog should open onto.
     *  Modal.svelte looks for `[autofocus]` after showModal(); without it the
     *  native dialog-focusing steps land on the first focusable child, which is
     *  the ✕ — the exit. Only ever set it on ONE field per dialog, and only
     *  inside a dialog: on a plain page an autofocused control steals focus on
     *  load and skips whatever precedes it. */
    autofocus?: boolean;
  }

  let {
    name,
    label,
    type = "text",
    value = $bindable(""),
    description,
    error,
    required = false,
    autocomplete,
    placeholder,
    minlength,
    maxlength,
    pattern,
    inputmode,
    rows = 4,
    autofocus = false,
  }: Props = $props();

  const uid = $props.id();
  const inputId = `${uid}-input`;
  const descriptionId = `${uid}-description`;
  const errorId = `${uid}-error`;

  const describedBy = $derived(
    [description ? descriptionId : null, error ? errorId : null].filter(Boolean).join(" ") ||
      undefined,
  );

  // One string, two controls: the input and the textarea carried the same class
  // list copy-pasted, which is exactly how a fix lands on one control and not
  // the other. Kept as a literal so Tailwind's source scan still sees every
  // class.
  //
  // Field sits on the page's own ground and takes the theme's roles, so it
  // reads in Night and Day alike (Julia, 2026-12-10: "not the big white block
  // around the contact form"; it had sat on a fixed white panel since #98).
  // The border is `ink-muted`: 5.48:1 on Night's ground, 5.50:1 on Day's,
  // clearing WCAG 1.4.11's 3:1 for a control's edge. Focused, border and ring
  // turn `ink`: 16.68:1 in both. The control is transparent with `ink` text,
  // and the page's own color-scheme (dark on Night, light on Day) draws its
  // autofill, so a filled field keeps light text on dark or dark on light.
  //
  // Red is `--error-ink` (app.css): red-400 on Night (5.78:1) and red-700 on
  // Day (6.42:1), set on each theme's selector over a zero-specificity
  // default, so Day on <html> and a Night island inside it both get their
  // own. A white panel elsewhere sets both `data-theme="day"` and a light
  // color-scheme on itself: the attribute swaps the colours, but
  // `color-scheme` is set only on the root, and without it the panel's
  // autofill would be drawn dark.
  //
  // `focus:outline-hidden`, NOT the outline utility's `-none` form: in Tailwind
  // v4 that one resolves to `outline-style: none` and takes the forced-colors
  // fallback with it. Under forced colours the engine drops the box-shadow
  // ring, so that transparent 2px outline is the only focus affordance left.
  // (The `-none` form is named in pieces on purpose: Tailwind's scan reads
  // comments, and a whole class name here would ship as dead CSS; #94.)
  const controlClass =
    "border-2 border-ink-muted rounded bg-transparent text-ink px-3 py-2 " +
    "transition-[border-color,box-shadow] duration-150 ease-out motion-reduce:transition-none " +
    "focus:outline-hidden focus:border-ink focus:ring-2 focus:ring-ink " +
    "aria-invalid:border-(--error-ink)";
  const errorText = "text-(--error-ink)";
</script>

<div class="flex flex-col gap-1">
  <label for={inputId} class="text-sm font-medium">
    {label}
    {#if required}
      <span aria-hidden="true" class={errorText}>*</span>
      <span class="sr-only">(required)</span>
    {/if}
  </label>

  {#if description}
    <p id={descriptionId} class="text-sm text-ink-muted">{description}</p>
  {/if}

  {#if type === "textarea"}
    <!-- svelte-ignore a11y_autofocus -->
    <textarea
      id={inputId}
      {name}
      {required}
      {rows}
      {placeholder}
      {minlength}
      {maxlength}
      {autocomplete}
      {autofocus}
      bind:value
      aria-describedby={describedBy}
      aria-invalid={error ? "true" : undefined}
      class={controlClass}></textarea>
  {:else}
    <!-- svelte-ignore a11y_autofocus -->
    <input
      id={inputId}
      {type}
      {name}
      {required}
      {placeholder}
      {minlength}
      {maxlength}
      {pattern}
      {autocomplete}
      {inputmode}
      {autofocus}
      bind:value
      aria-describedby={describedBy}
      aria-invalid={error ? "true" : undefined}
      class={controlClass}
    />
  {/if}

  {#if error}
    <p id={errorId} role="alert" class="text-sm {errorText}">{error}</p>
  {/if}
</div>
