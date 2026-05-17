# Plan: Issue #64 — Submit button disabled while request is in-flight (no double-submits)

## Summary

During an active Formspree HTTP request, all form-submit and navigation buttons must be
disabled so that a user cannot trigger a second submission (or navigate away, invalidating
the in-flight request). This applies to two independent surfaces:

1. **Trial booking wizard** (`docs/js/trial.js`) — the "Rezervasyonu Onayla" button on
   step 4, and the "← Geri" back button that is currently *not* disabled during flight.
2. **Contact forms** (`docs/js/contact-forms.js`) — the `[data-cf-submit]` submit button.

The contact-form surface is already fully implemented. The trial wizard is partially
implemented: the submit (Next) button is correctly disabled, but the Back button and the
`updateButtons()` helper are not guarded against the in-flight state.

---

## Scope and Assumptions

- Only the two JavaScript modules listed above are in scope.
- No new files. No HTML changes needed; the disabled CSS styles (`opacity: .4;
  cursor: not-allowed`) are already defined in `trial.html`.
- "Disabled" means `element.disabled = true` (native attribute). The existing CSS already
  renders this correctly for both buttons.
- The fix must not affect the isClientSideOnly fast-path in `contact-forms.js` (no real
  network call → no loading state needed there, by design).

---

## Affected Areas

| File | What needs to change |
|---|---|
| `docs/js/trial.js` | `submitForm()` — disable back button; add `submitting` flag; restore back button on error/catch |
| `docs/js/trial.js` | `updateButtons()` — guard all state changes behind `!submitting` |
| `docs/js/contact-forms.js` | Already correct — no changes required |

---

## Current State Analysis

### contact-forms.js (complete)

`setLoading(loading)` (lines 87–91) sets `submitBtn.disabled = loading` and swaps button
text. It is called with `setLoading(true)` before the `fetch`, and `setLoading(false)` in
a trailing `.then()` that runs after both the success and error paths. This is correct.

### trial.js (partially complete)

`submitForm()` (lines 421–462):
- ✅ Disables `trial-btn-next` and shows "Gönderiliyor…" before `fetch`.
- ✅ Re-enables `trial-btn-next` on Formspree error response.
- ✅ Re-enables `trial-btn-next` on network `catch`.
- ❌ Does **not** disable `trial-btn-back` — user can click "← Geri" during flight,
  which calls `goTo(3)` → `render()` → `updateButtons()`, stomping the disabled state
  and leaving the wizard in an inconsistent state when the fetch eventually resolves.

`updateButtons()` (lines 178–191):
- ❌ At step 4, unconditionally sets `btnNext.disabled = false`. If this function is
  called while a request is in-flight (e.g., due to the back-button race above), it
  re-enables the submit button prematurely.

---

## Implementation Steps

Work entirely within `docs/js/trial.js`.

### Step 1 — Add a `submitting` flag

Declare a module-level boolean immediately after the `var state = loadState();` line:

```javascript
var state = loadState();
var submitting = false;   // true while Formspree POST is in-flight
```

### Step 2 — Guard `updateButtons()` against the in-flight state

In `updateButtons()`, wrap the block that sets `btnNext` so it is a no-op when
`submitting` is true. The back button should also be locked:

```javascript
function updateButtons() {
  var btnBack = document.getElementById('trial-btn-back');
  var btnNext = document.getElementById('trial-btn-next');
  if (submitting) {
    if (btnBack) btnBack.disabled = true;
    // btnNext is already disabled by submitForm(); leave it alone
    return;
  }
  if (btnBack) btnBack.disabled = state.step === 1;
  if (btnNext) {
    if (state.step === TOTAL_STEPS) {
      btnNext.textContent = 'Rezervasyonu Onayla';
      btnNext.disabled = false;
    } else {
      btnNext.textContent = 'İleri →';
      btnNext.disabled = !isCurrentStepValid();
    }
  }
}
```

### Step 3 — Set and clear `submitting` in `submitForm()`

At the start of `submitForm()`, set `submitting = true` and disable both buttons.
In every completion path (success, error response, and network catch) set
`submitting = false` and call `updateButtons()` so button states are re-derived
from `state` consistently.

Replace the existing `submitForm()` body with:

```javascript
function submitForm() {
  var form = document.getElementById('trial-form');
  var errEl = document.getElementById('trial-submit-error');
  var btnBack = document.getElementById('trial-btn-back');
  var btnNext = document.getElementById('trial-btn-next');

  if (!form) return;
  if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }

  submitting = true;
  if (btnBack) btnBack.disabled = true;
  if (btnNext) { btnNext.disabled = true; btnNext.textContent = 'Gönderiliyor…'; }

  var formData = new FormData(form);

  fetch(FORMSPREE_URL, {
    method: 'POST',
    body: formData,
    headers: { 'Accept': 'application/json' }
  })
    .then(function (res) {
      if (res.ok) {
        clearState();
        submitting = false;
        document.getElementById('trial-wizard').style.display = 'none';
        document.getElementById('trial-nav').style.display = 'none';
        var success = document.getElementById('trial-success');
        if (success) success.style.display = 'block';
        if (window.Toast) window.Toast.show('Rezervasyon gönderildi — en kısa sürede sizinle iletişime geçeceğiz.', 'success');
      } else {
        return res.json().then(function (data) {
          var msg = (data.errors && data.errors.length)
            ? data.errors.map(function (e) { return e.message; }).join(', ')
            : 'Bir hata oluştu. Lütfen tekrar deneyin.';
          if (errEl) { errEl.textContent = msg; errEl.style.display = 'block'; }
          submitting = false;
          updateButtons();
          if (window.Toast) window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error');
        });
      }
    })
    .catch(function () {
      if (errEl) { errEl.textContent = 'Bağlantı hatası. Lütfen tekrar deneyin.'; errEl.style.display = 'block'; }
      submitting = false;
      updateButtons();
      if (window.Toast) window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error');
    });
}
```

Key changes vs. current code:
- `submitting = true` before fetch; `submitting = false` in every terminal path.
- `btnBack.disabled = true` set alongside `btnNext.disabled = true`.
- Error/catch paths call `updateButtons()` instead of directly manipulating button
  properties, so the re-enabling logic stays in one place.
- Success path: `clearState()` moved before hiding the wizard (order fix: prevents any
  stale render from a storage-change event; functionally equivalent in practice).

---

## Validation Strategy

### Manual testing checklist

1. **Happy path — trial form**
   - Navigate to `trial.html`, complete all 4 steps, click "Rezervasyonu Onayla".
   - While "Gönderiliyor…" is showing, both the Next and Back buttons must be visually
     disabled (opacity 0.4, cursor not-allowed).
   - Clicking either button must have no effect.
   - On success, success panel appears and wizard hides.

2. **Error path — trial form**
   - Use an invalid Formspree URL (or network throttling to force failure).
   - Submit on step 4. Both buttons are disabled during flight.
   - On error, both buttons re-enable; "Rezervasyonu Onayla" text is restored; error
     message is visible.

3. **Back-button-during-flight race (the core bug)**
   - Throttle the network in DevTools to "Slow 3G".
   - Click "Rezervasyonu Onayla", then immediately click "← Geri".
   - The Back button must remain disabled (click must not navigate to step 3).
   - The fetch must complete normally (success or error) with the UI in step 4.

4. **Contact form — happy path**
   - Navigate to `contact.html`, fill the form, submit.
   - "SEND NOW" button is disabled with text "Sending…" during flight.
   - On success, success message appears; button is re-enabled and reads "SEND NOW" again
     (form was reset, so this is the expected state).

5. **Contact form — client-side-only path**
   - When the Formspree action contains "YOUR_FORM_ID", form submits instantly without a
     loading state. Verify this fast-path still works and no loading state is shown.

### No automated tests

This project has no automated test runner. Manual steps above cover the functional
requirement. Consider DevTools network throttling for reliable slow-path testing.

---

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| `res.json()` itself rejects (malformed body on error response) | The `.catch` at the outer level handles this and resets `submitting`. |
| A future call to `render()` or `updateButtons()` inside an unrelated event adds a re-enable path | The `submitting` guard in `updateButtons()` is the single source of truth — any new call site is automatically protected. |
| `contact-forms.js` `setLoading(false)` runs even after the success branch (form already hidden) | Intentional by design — the trailing `.then()` re-enables the reset form, which is the correct UI state for a visible, cleared form. No change needed. |

---

## Success Criteria

- Clicking "Rezervasyonu Onayla" on step 4 disables both navigation buttons for the
  entire duration of the Formspree POST.
- Clicking "← Geri" while a POST is in-flight has no effect (button appears and behaves
  as disabled).
- On POST failure (error response or network error), both buttons are re-enabled and the
  wizard remains on step 4 with the error message visible.
- On POST success, the success panel is shown; the wizard and nav are hidden (button state
  is irrelevant at this point).
- The contact form submit button is disabled during its Formspree POST and re-enabled
  after completion (behaviour already shipping; no regression).
