# Plan: 4-Step Free Trial Lesson Booking Flow (#25)

## Summary

Add a guided 4-step reservation wizard so prospective students can request a free trial lesson without facing a single overwhelming form. The wizard collects lesson details, preferred time, contact info, and confirms the booking via Formspree email submission. State persists in `localStorage` so users can resume after a page refresh.

---

## Scope and Assumptions

- **Delivery**: New standalone page `docs/trial.html` (not a modal). A dedicated page is bookmarkable, easily linked from nav, and keeps the HTML/JS simpler than an overlay.
- **No backend**: All availability is mocked client-side. Formspree handles the actual email delivery.
- **Formspree form ID**: The implementor replaces the placeholder `YOUR_FORM_ID` (same pattern already used in `docs/aboutUs.html`).
- **Instruments**: 7 options as specified — Piyano, Gitar, Bas, Davul, Vokal, Ukulele, Harmoni.
- **Mock busy slots**: Deterministic client-side rule (see Step 2 detail) — no server call needed.
- **Language**: UI text in Turkish to match the issue requirements; page title/meta in English to stay consistent with the rest of the site.
- **Nav link**: Add "FREE TRIAL" to the navigation in all pages (optional per issue; included for discoverability).

---

## Affected Areas

| File | Action |
|---|---|
| `docs/trial.html` | **Create** — new page with full 4-step wizard |
| `docs/js/trial.js` | **Create** — all wizard logic (vanilla JS, IIFE, same style as `testimonials.js`) |
| `docs/index.html` | **Edit** — add "FREE TRIAL" link to desktop nav + responsive sidebar |
| `docs/aboutUs.html` | **Edit** — add "FREE TRIAL" link to desktop nav + responsive sidebar |
| `docs/classes.html` | **Edit** — add "FREE TRIAL" link to desktop nav + responsive sidebar |
| `docs/contact.html` | **Edit** — add "FREE TRIAL" link to desktop nav + responsive sidebar |

---

## Technical Design

### Wizard State (localStorage key: `mikeTrialState`)

```json
{
  "step": 1,
  "instrument": "",
  "age": 18,
  "date": "",
  "time": "",
  "name": "",
  "email": "",
  "phone": "",
  "note": ""
}
```

The state is saved after every user interaction and loaded on `DOMContentLoaded`. On successful Formspree submit the key is deleted.

---

### Step 1 — Ders Bilgisi (Lesson Info)

**Instrument selection** — 7 clickable cards rendered in a 3-4 column CSS grid:

```
[ Piyano ] [ Gitar ] [ Bas ] [ Davul ]
[ Vokal ] [ Ukulele ] [ Harmoni ]
```

Each card is a `<button>` with `data-instrument="..."`. Clicking adds `.trial-card--selected` and stores `state.instrument`. Only one card can be selected at a time.

**Age input** — `<input type="range" min="5" max="80" id="trial-age">` with a live-updating `<output>` element showing the current value. Default: 18.

**Validation**: `state.instrument !== ""` (age always has a value from the slider so no separate check needed).

---

### Step 2 — Tarih & Saat (Date & Time)

**Calendar** — next 14 days rendered as a 7-column date grid. Each day is a `<button>` with:
- `data-date="YYYY-MM-DD"` attribute
- Abbreviated day name (Mon, Tue …) and day number displayed
- Today is day 0 (index 0 = tomorrow is day 1)
- Past dates are excluded; all 14 dates are future dates

**Time slots** — generated based on the selected date's day of week:
- Weekdays (Mon–Fri): 16:00, 17:00, 18:00, 19:00
- Weekends (Sat–Sun): 10:00, 11:00, 12:00, 13:00, 14:00, 15:00, 16:00, 17:00

**Mock busy slots** — deterministic formula so UI is realistic without a backend call:
```js
function isBusy(dayOffset, hour) {
  return (dayOffset * 7 + hour) % 4 === 0;
}
```
Busy slots render as `<button disabled class="trial-slot--busy">`. They cannot be selected.

**Interaction**: Selecting a date re-renders the slot list. Selecting a slot stores `state.time`. Changing the date clears `state.time`.

**Validation**: `state.date !== "" && state.time !== ""`

---

### Step 3 — İletişim (Contact)

Four fields:

| Field | Input type | Required | Validation rule |
|---|---|---|---|
| Ad Soyad | `text` | Yes | length ≥ 2 |
| Email | `email` | Yes | native email pattern + `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` |
| Telefon | `tel` | Yes | `/^[\d\s\-\+\(\)]{7,15}$/` |
| Ek Not | `textarea` | No | — |

Validation runs on each field's `blur` event. Error messages appear in a `<span class="trial-error">` below each field. The "İleri" button stays disabled until all required fields pass.

---

### Step 4 — Özet & Onay (Summary & Confirm)

Displays a read-only summary table:

```
Enstrüman   Piyano
Yaş         28
Tarih        Salı, 13 Mayıs 2026
Saat        17:00
Ad Soyad    Jane Doe
Email       jane@example.com
Telefon     +1 530 575 1227
Ek Not      —
```

**Form submit**: A `<form>` with `action="https://formspree.io/f/YOUR_FORM_ID"` and `method="POST"` holds hidden `<input>` elements populated from state. The "Rezervasyonu Onayla" button submits this form via `fetch` (same pattern as `aboutUs.html` review form).

**Success screen** (`#trial-success`): Shown after a successful Formspree response (`res.ok`). All wizard steps are hidden. Text:
> "Rezervasyonunuz alındı, 24 saat içinde dönüş yapacağız."

`localStorage` key is deleted on success.

**Error handling**: If Formspree returns an error, display an inline error message; do not clear state.

---

### Progress Bar / Step Indicator

```
[1 Ders Bilgisi] — [2 Tarih & Saat] — [3 İletişim] — [4 Özet]
```

Rendered as four `<div class="trial-step-indicator">` elements. Current step gets `.trial-step-indicator--active`; completed steps get `.trial-step-indicator--done`. Rendered above the wizard content.

---

### Navigation Buttons

- `#trial-btn-back` — disabled (visually) on step 1; goes to previous step
- `#trial-btn-next` — disabled when current step is invalid; advances or submits on step 4

Both buttons are always present in the DOM; JS manages their `disabled` state on every state change.

---

### CSS Strategy

All custom styles go in a `<style>` block inside `<head>` of `trial.html`, consistent with how `index.html` embeds its testimonials carousel styles. Reuse existing NicDark utility classes (`nicdark_bg_green`, `nicdark_color_white`, `nicdark_border_radius_3`, grid classes, etc.) wherever possible.

Custom classes needed:

| Class | Purpose |
|---|---|
| `.trial-wizard` | Main wizard wrapper, max-width 800px, centered |
| `.trial-steps` | Step indicator row (flex) |
| `.trial-step-indicator` | Single step pill |
| `.trial-step-indicator--active` | Current step highlight (green) |
| `.trial-step-indicator--done` | Completed step (grey-green) |
| `.trial-step-connector` | Horizontal line between pills |
| `.trial-panel` | One step's content, `display:none` by default |
| `.trial-panel--active` | Visible panel |
| `.trial-instrument-grid` | CSS grid for instrument cards |
| `.trial-instrument-card` | Individual instrument button card |
| `.trial-instrument-card--selected` | Selected state (green border/bg) |
| `.trial-date-grid` | 7-column date grid |
| `.trial-date-btn` | Single date button |
| `.trial-date-btn--selected` | Selected date |
| `.trial-slot-grid` | Time slot grid |
| `.trial-slot-btn` | Single time slot button |
| `.trial-slot-btn--selected` | Selected slot |
| `.trial-slot--busy` | Disabled/busy slot (grey, strikethrough) |
| `.trial-field-group` | Label + input + error wrapper |
| `.trial-error` | Inline validation error text (red) |
| `.trial-summary-table` | Step 4 summary table |
| `.trial-nav` | Back/Next button row |
| `.trial-success` | Post-submit success screen |

---

### JS Architecture (`docs/js/trial.js`)

```
(function () {
  'use strict';

  var STORAGE_KEY = 'mikeTrialState';
  var FORMSPREE_URL = 'https://formspree.io/f/YOUR_FORM_ID';
  var INSTRUMENTS = ['Piyano','Gitar','Bas','Davul','Vokal','Ukulele','Harmoni'];
  var TOTAL_STEPS = 4;

  var state = loadState();

  function loadState() { ... }          // read from localStorage, return defaults if missing
  function saveState() { ... }          // JSON.stringify to localStorage
  function clearState() { ... }         // remove key

  // Rendering
  function render() { ... }             // top-level: update indicator, show correct panel, update buttons
  function renderStep1() { ... }        // instrument cards + age slider
  function renderStep2() { ... }        // date grid + slot grid
  function renderStep3() { ... }        // restore field values from state
  function renderStep4() { ... }        // populate summary table + hidden form inputs

  // Validation
  function isStep1Valid() { ... }
  function isStep2Valid() { ... }
  function isStep3Valid() { ... }

  // Navigation
  function goTo(step) { state.step = step; saveState(); render(); }
  function goNext() { goTo(state.step + 1); }
  function goBack() { goTo(state.step - 1); }

  // Event binding
  function bindStep1() { ... }          // instrument card clicks, slider input
  function bindStep2() { ... }          // date button clicks, slot button clicks
  function bindStep3() { ... }          // field blur/input events
  function bindNav() { ... }            // back/next button clicks

  // Formspree submit
  function submitForm() { ... }         // fetch POST, handle ok/error, show success or error

  // Boot
  function ready(fn) { ... }            // DOMContentLoaded shim (same as testimonials.js)
  ready(function () {
    render();
    bindStep1(); bindStep2(); bindStep3(); bindNav();
  });
}());
```

---

## Implementation Steps

> Work through these in order. Each step is independently verifiable.

### Step 1 — Create `docs/js/trial.js` skeleton

1. Create `docs/js/trial.js` with the IIFE wrapper, constants, and `loadState` / `saveState` / `clearState` helpers.
2. Implement `render()` that reads `state.step` and toggles `.trial-panel--active` on the right panel.
3. Implement `goTo()`, `goBack()`, `goNext()`.
4. Implement `bindNav()` to wire Back/Next buttons.
5. Implement all three `isStepNValid()` functions and call them inside `render()` to set `disabled` on the Next button.

### Step 2 — Create `docs/trial.html`

1. Copy the header/footer/nav shell from `docs/index.html` as the starting point.
2. Change `<title>` to `"Ücretsiz Deneme Dersi | Mike Askew School of Music"`.
3. Replace the hero image block with a compact banner (`img/parallax/img39.jpg`, height ~200px, text: "Ücretsiz Deneme Dersi").
4. Add the `<style>` block with all custom CSS classes listed above.
5. Add the progress indicator bar HTML (`#trial-steps`).
6. Add 4 `.trial-panel` divs (`id="panel-1"` through `id="panel-4"`), each containing the step HTML described in the Technical Design section.
7. Add the Back/Next nav row (`#trial-btn-back`, `#trial-btn-next`).
8. Add the `#trial-success` success screen (initially hidden).
9. Add the Formspree `<form id="trial-form">` with hidden inputs (initially hidden; submitted by JS).
10. Add `<script src="js/trial.js">` before `</body>`.

### Step 3 — Implement Step 1 logic

1. In `renderStep1()`: generate instrument card buttons from `INSTRUMENTS` array; mark selected card; set slider value and label.
2. In `bindStep1()`: instrument card clicks → update `state.instrument`, `saveState()`, `render()`; slider `input` event → update `state.age`, `saveState()`.

### Step 4 — Implement Step 2 logic

1. Write `generateDates()`: returns array of 14 `Date` objects starting from tomorrow.
2. Write `generateSlots(date)`: returns array of hour strings based on weekday/weekend rule.
3. Write `isBusy(dayOffset, hour)`: `(dayOffset * 7 + hour) % 4 === 0`.
4. In `renderStep2()`: render date grid; render slot grid for `state.date` (or empty if no date selected); mark selections and busy slots.
5. In `bindStep2()`: date button clicks → update `state.date`, clear `state.time`, `saveState()`, `renderStep2()`; slot clicks → update `state.time`, `saveState()`, call `render()` to refresh Next button state.

### Step 5 — Implement Step 3 logic

1. In `renderStep3()`: restore field values from state.
2. In `bindStep3()`: on each field's `blur` and `input` events, validate and show/hide `.trial-error` spans; call `render()` to update Next button.
3. On field `input` events, update the corresponding `state` property and `saveState()`.

### Step 6 — Implement Step 4 logic

1. In `renderStep4()`: populate all cells in `#trial-summary-table`; populate hidden `<input>` fields in `#trial-form`.
2. In `submitForm()`: collect `FormData` from `#trial-form`, `fetch` POST to `FORMSPREE_URL` with `Accept: application/json` header. On `res.ok`: hide wizard, hide nav, show `#trial-success`, `clearState()`. On error: show inline error message below the confirm button.
3. Bind the "Rezervasyonu Onayla" button (it's the same `#trial-btn-next` on step 4; `bindNav()` routes step-4 next-click to `submitForm()`).

### Step 7 — Add nav links

In `docs/index.html`, `docs/aboutUs.html`, `docs/classes.html`, `docs/contact.html`:
- In the desktop nav `<ul>`: add `<li><a href="trial.html">FREE TRIAL</a></li>` after the CONTACT link.
- In the responsive sidebar `<ul>`: add the same `<li>`.

---

## Validation Strategy

### Manual test checklist (matches the Demo flow in the issue)

1. Open `docs/trial.html` in a browser.
2. **Step 1**: Click each instrument card — only one stays selected. Move the age slider — the displayed value updates live. Confirm "İleri" is disabled until an instrument is selected.
3. **Step 2**: Click a date — slot list renders. Click a busy slot — nothing happens (disabled). Click a free slot — it highlights. Confirm "İleri" is disabled until both date and slot are selected.
4. **Step 4 via Back**: From step 3 navigate to step 4, click "Geri" — data in step 3 is preserved.
5. **Step 3 validation**: Submit with empty fields — errors appear. Enter invalid email format — error appears. Fill all required fields correctly — "İleri" becomes enabled.
6. **Step 4 summary**: Verify all selected values appear correctly in the table.
7. **LocalStorage persistence**: Fill steps 1–3, then hard-refresh the page. Wizard resumes at the correct step with all data intact.
8. **Submit**: Click "Rezervasyonu Onayla" with a real Formspree form ID — verify email arrives and success screen shows.
9. **Mobile**: Test layout at ≤ 480px viewport — wizard, cards, and buttons should be usable.

### Edge cases to verify

- Selecting a new date after a slot was selected clears the slot selection.
- Clicking "Geri" on step 1 does nothing (button is disabled).
- Navigating from step 4 back to step 2 and changing the date/time updates the step 4 summary when the user returns.
- `localStorage` is absent (private browsing) — the wizard still works, just without persistence.

---

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Formspree form ID not yet provisioned | Use placeholder `YOUR_FORM_ID`; implementor creates a Formspree account and replaces it. Add a prominent `<!-- TODO: replace YOUR_FORM_ID -->` comment. |
| NicDark grid classes may not provide enough columns for 7 instrument cards on mobile | Use custom `trial-instrument-grid` CSS (`display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr))`) instead of relying on NicDark grid. |
| `fetch` not available in very old browsers | The existing `testimonials.js` already uses `fetch`, so browser support expectations are already set. No polyfill needed. |
| `localStorage` quota exceeded | Catch `QuotaExceededError` in `saveState()` and silently ignore — the wizard still works for the session. |
| Date generation crosses DST boundary | Use `Date` with only `.getFullYear()`, `.getMonth()`, `.getDate()` arithmetic; never rely on time-of-day for date identity. |
| Issue #4 (Formspree) may define the form ID | Treat the form ID as a deployment-time configuration. If issue #4 delivers a known ID, replace the placeholder before shipping. |

---

## Success Criteria

- `docs/trial.html` opens in a browser and all 4 steps are navigable.
- Back/Next buttons are correctly enabled/disabled based on step validity.
- Page refresh on any step restores wizard state from `localStorage`.
- Formspree endpoint receives the full payload (all 8 fields) on submit.
- Success message is displayed after submit and `localStorage` key is cleared.
- Layout is usable on a 375px-wide mobile viewport.
- Nav in all existing pages contains a "FREE TRIAL" link to `trial.html`.
