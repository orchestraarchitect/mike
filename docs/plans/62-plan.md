# Implementation Plan: Issue #62 — Toast Notifications on Success and Error Paths

## Summary

Add a reusable toast notification module (`docs/js/toast.js`) that surfaces brief feedback messages when forms are submitted. The toast must appear on both success and error outcomes, auto-dismiss after 5 seconds, and allow manual dismissal via a close button. The module is consumed by the trial booking wizard (`trial.js`) and the contact form handler (`contact-forms.js`).

---

## Scope and Assumptions

- **Delivery**: A standalone `docs/js/toast.js` file that exposes `window.Toast.show(msg, type)`. No framework, no build step.
- **Consumers**: `trial.js` (trial booking submission) and `contact-forms.js` (contact page forms). Both already issue `window.Toast.show()` calls — this module fulfills that contract.
- **Type values**: `'success'` (green) and `'error'` (red). Any other value defaults to success styling.
- **Stacking**: Multiple toasts can exist simultaneously; each is independently dismissible.
- **CSS**: Toast styles are added to `docs/css/nicdark_style.scss` as a clearly separated section, then compiled to `docs/css/nicdark_style.css`.
- **Accessibility**: The container uses `aria-live="polite"` and each toast uses `role="alert"`.

---

## Affected Areas

| File | Action |
|---|---|
| `docs/js/toast.js` | **Create** — reusable toast module |
| `docs/css/nicdark_style.scss` | **Edit** — add toast CSS rules (section 12) |
| `docs/css/nicdark_style.css` | **Compile** — regenerate from SCSS |
| `docs/trial.html` | **Edit** — add `<script src="js/toast.js">` before `trial.js` |
| `docs/contact.html` | **Edit** — add `<script src="js/toast.js">` before `contact-forms.js` |
| `docs/index.html` | **Edit** — add `<script src="js/toast.js">` before `contact-forms.js` |

---

## Technical Design

### `window.Toast` API

```javascript
window.Toast.show(msg, type)
```

| Parameter | Type | Description |
|---|---|---|
| `msg` | string | Human-readable message to display |
| `type` | `'success'` \| `'error'` | Controls background colour; defaults to `'success'` |

### Toast DOM Structure

The module creates and manages its own container lazily (first call inserts it):

```html
<div id="toast-container" aria-live="polite" aria-atomic="false">
  <div class="toast-item toast--success" role="alert">
    <span class="toast-text">Rezervasyon gönderildi — en kısa sürede sizinle iletişime geçeceğiz.</span>
    <button class="toast-close" aria-label="Dismiss">×</button>
  </div>
</div>
```

`#toast-container` is appended to `<body>` once and reused for all subsequent toasts. It is positioned `fixed` top-right via CSS.

### Show / Dismiss Lifecycle

1. `show()` creates a `.toast-item` element with the correct type class.
2. The element is appended to `#toast-container` with `transform: translateX(110%)` (off-screen right).
3. Two nested `requestAnimationFrame` calls trigger the transition to `transform: translateX(0)` (slide-in effect).
4. A `setTimeout(dismiss, 5000)` schedules auto-dismissal.
5. The close button fires `dismiss()` immediately on click.
6. `dismiss()` removes `.toast-item--visible`, waits for `transitionend`, then removes the element from the DOM.

### `docs/js/toast.js` — Full Module

```javascript
(function () {
  'use strict';

  var DISMISS_DELAY = 5000;

  function getContainer() {
    var el = document.getElementById('toast-container');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'toast-container';
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'false');
    document.body.appendChild(el);
    return el;
  }

  function show(msg, type) {
    var container = getContainer();

    var toast = document.createElement('div');
    toast.className = 'toast-item toast--' + (type === 'error' ? 'error' : 'success');
    toast.setAttribute('role', 'alert');

    var text = document.createElement('span');
    text.className = 'toast-text';
    text.textContent = msg;

    var closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss');
    closeBtn.textContent = '×';

    toast.appendChild(text);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        toast.classList.add('toast-item--visible');
      });
    });

    var timer;

    function dismiss() {
      clearTimeout(timer);
      toast.classList.remove('toast-item--visible');
      toast.addEventListener('transitionend', function onEnd() {
        toast.removeEventListener('transitionend', onEnd);
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      });
    }

    closeBtn.addEventListener('click', dismiss);
    timer = setTimeout(dismiss, DISMISS_DELAY);
  }

  window.Toast = { show: show };

}());
```

### CSS Rules (add to `nicdark_style.scss` after all media-query blocks)

```scss
/* 12 TOAST NOTIFICATIONS -------------------------------------------------- */

#toast-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}

.toast-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-radius: 4px;
  color: #fff;
  font-size: 14px;
  line-height: 1.4;
  max-width: 340px;
  min-width: 240px;
  pointer-events: all;
  transform: translateX(110%);
  transition: transform 0.3s ease;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.toast-item--visible {
  transform: translateX(0);
}

.toast--success { background-color: #4caf50; }

.toast--error { background-color: #f44336; }

.toast-text { flex: 1; }

.toast-close {
  background: none;
  border: none;
  color: #fff;
  font-size: 20px;
  cursor: pointer;
  padding: 0;
  line-height: 1;
  flex-shrink: 0;
  opacity: 0.8;
}

.toast-close:hover { opacity: 1; }

@media only screen and (max-width: 479px) {
  #toast-container {
    top: 10px;
    right: 10px;
    left: 10px;
  }

  .toast-item {
    max-width: 100%;
    min-width: 0;
  }
}
```

### Toast Trigger Points

**`docs/js/trial.js` — `submitForm()`**

```javascript
// Success
if (window.Toast) window.Toast.show('Rezervasyon gönderildi — en kısa sürede sizinle iletişime geçeceğiz.', 'success');

// Error (Formspree error response)
if (window.Toast) window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error');

// Network error (.catch)
if (window.Toast) window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error');
```

**`docs/js/contact-forms.js` — `initContactForm()`**

```javascript
// Client-side only mode (placeholder Formspree ID)
if (window.Toast) window.Toast.show('Message sent — we\'ll be in touch.', 'success');

// Live Formspree success
if (window.Toast) window.Toast.show('Message sent — we\'ll be in touch.', 'success');

// Formspree error response
if (window.Toast) window.Toast.show('Couldn\'t send. Please try again or email us directly.', 'error');

// Network error (.catch)
if (window.Toast) window.Toast.show('Couldn\'t send. Please try again or email us directly.', 'error');
```

### Script Tag Order

`toast.js` **must load before** any script that calls `window.Toast.show()`.

**`docs/trial.html`**:
```html
<script src="js/toast.js" type="text/javascript"></script>
<script src="js/trial.js" type="text/javascript"></script>
```

**`docs/contact.html`** and **`docs/index.html`**:
```html
<script src="js/toast.js" type="text/javascript"></script>
<script src="js/contact-forms.js" type="text/javascript"></script>
```

---

## Implementation Steps

> Execute in order. Each step is independently verifiable.

### Step 1 — Create `docs/js/toast.js`

1. Create the file with the full IIFE module listed in the Technical Design section.
2. Verify `window.Toast` is exported and the IIFE is syntactically valid (open the file in a browser console: `window.Toast.show('Test', 'success')` should produce a green toast).

### Step 2 — Add Toast CSS to `nicdark_style.scss`

1. Append the CSS block (section 12) to the end of `docs/css/nicdark_style.scss`.
2. Compile: `sass docs/css/nicdark_style.scss docs/css/nicdark_style.css --style expanded --source-map`.
3. Confirm `.toast--success` and `.toast--error` rules appear in the compiled CSS.

### Step 3 — Wire `toast.js` into consuming HTML pages

1. In `docs/trial.html`: add `<script src="js/toast.js" type="text/javascript"></script>` on the line immediately before `<script src="js/trial.js"...>`.
2. In `docs/contact.html`: add the same tag immediately before `<script src="js/contact-forms.js"...>`.
3. In `docs/index.html`: add the same tag immediately before `<script src="js/contact-forms.js"...>`.

### Step 4 — Add `window.Toast.show()` calls in `trial.js`

In `docs/js/trial.js`, inside `submitForm()`:
- On `res.ok`: call `window.Toast.show('Rezervasyon gönderildi — en kısa sürede sizinle iletişime geçeceğiz.', 'success')` after hiding the wizard and before `clearState()`.
- In the `.then` error handler (non-OK response): call `window.Toast.show('Gönderilemedi. Lütfen tekrar deneyin veya bize doğrudan ulaşın.', 'error')` after updating the inline error element.
- In `.catch`: call the same error toast.

Guard every call with `if (window.Toast)` so the wizard degrades gracefully if `toast.js` fails to load.

### Step 5 — Add `window.Toast.show()` calls in `contact-forms.js`

In `docs/js/contact-forms.js`, inside the `form` submit handler and inside `initContactForm()`:
- Client-side only path (placeholder form ID): call `window.Toast.show('Message sent — we\'ll be in touch.', 'success')`.
- Live Formspree success (`res.ok`): call the same success toast.
- Formspree error response `.then`: call the error toast.
- `.catch`: call the error toast.

Guard each call with `if (window.Toast)`.

---

## Validation Strategy

### Manual test checklist

| # | Page | Action | Expected |
|---|---|---|---|
| 1 | `trial.html` | Complete all 4 wizard steps and submit (with placeholder form ID or real ID) | Green toast slides in from top-right: "Rezervasyon gönderildi…" |
| 2 | `trial.html` | Simulate Formspree error (disconnect network, resubmit) | Red toast: "Gönderilemedi. Lütfen tekrar deneyin…" |
| 3 | `trial.html` | Wait 5 seconds after a toast appears | Toast slides out and is removed from DOM |
| 4 | `trial.html` | Click the × button on a toast | Toast slides out and is removed immediately |
| 5 | `contact.html` | Submit contact form successfully | Green toast: "Message sent — we'll be in touch." |
| 6 | `contact.html` | Submit with network disconnected | Red error toast appears |
| 7 | Any page | Trigger two toasts in quick succession | Both stack vertically; each auto-dismisses independently |
| 8 | Mobile (≤ 479px) | Trigger any toast | Toast spans full width (left/right 10px margins) |
| 9 | Screen reader (NVDA/VoiceOver) | Trigger a success toast | `aria-live="polite"` region announces the message |

### Edge cases

- `toast.js` loads but `nicdark_style.css` is not compiled — toast appears but without styles; the `dismiss` logic still works.
- Rapid form submissions fire multiple toasts — each is independently dismissed.
- User dismisses a toast just as auto-dismiss timer fires — `clearTimeout(timer)` inside `dismiss()` prevents a double-dismiss.
- `transitionend` never fires (e.g., reduced-motion) — element stays in DOM but is invisible; acceptable for this project scope.

---

## Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Script load order — `trial.js` / `contact-forms.js` calls `window.Toast` before `toast.js` loads | Guard every call with `if (window.Toast)`. Ensure `toast.js` script tag appears before the consumer script tag in the HTML. |
| SCSS compilation forgotten — CSS file not updated | After editing `.scss`, always run the `sass` compile command and commit both files together. |
| `transitionend` fires multiple times in some browsers | Use a one-time listener (`removeEventListener` inside the handler) — already handled in the module design. |
| Double-dismiss race between auto-timer and manual click | `clearTimeout(timer)` at the top of `dismiss()` prevents the timer callback from running after a manual close. |
| `pointer-events: none` on container blocks close button | Individual `.toast-item` has `pointer-events: all` to override the container rule. |

---

## Success Criteria

1. `window.Toast.show('...', 'success')` and `window.Toast.show('...', 'error')` produce visually distinct (green / red) toast notifications.
2. Each toast slides in from the right and auto-dismisses exactly 5 seconds after appearing.
3. Clicking the × button dismisses the toast immediately regardless of the auto-dismiss timer.
4. Both the trial booking form (`trial.html`) and the contact form (`contact.html`) display the toast on success and on error.
5. No JavaScript errors are thrown when `toast.js` is loaded on pages that do not call `window.Toast`.
6. Toast CSS is present in the compiled `nicdark_style.css` file.
