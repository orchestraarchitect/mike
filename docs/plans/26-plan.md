# Implementation Plan: Issue #26 — İnteraktif Kulak Eğitimi (Aralık Tahmini) Widget

## Summary

Add an interactive ear-training page (`docs/practice.html`) to the Mike Askew School of Music static site. The page hosts a self-contained interval-guessing widget powered by the Web Audio API (no external audio files). The widget plays two tones sequentially, the user guesses the musical interval, and receives immediate visual feedback. A difficulty selector exposes 3, 6, or all 12 intervals. Navigation links pointing to the new page are added to all four existing HTML pages.

---

## Scope and Assumptions

- **In scope**: `docs/practice.html`, `docs/js/ear-training.js`, navigation updates in `index.html`, `aboutUs.html`, `classes.html`, `contact.html`, and this plan document.
- **Out of scope**: Backend, build tooling, automated tests (the project has none), any change to `nicdark_style.css` or `nicdark_plugins.js`.
- **Assumptions**:
  - All browsers targeted support Web Audio API (all evergreen browsers do).
  - AudioContext must be created (or resumed) inside a user-gesture handler to comply with autoplay policy — the "Çal" button click is that gesture.
  - The site is served as static files; no server-side processing.
  - Turkish UI strings match the issue spec; no i18n infrastructure needed.
  - The "Artık 4'lü / Azalmış 5'li" (tritone, 6 semitones) is included in Hard mode as the 12th unique interval.

---

## Affected Areas

| File | Change type |
|------|-------------|
| `docs/practice.html` | **New** — full page with widget |
| `docs/js/ear-training.js` | **New** — widget logic |
| `docs/index.html` | **Modify** — add "PRACTICE" to 3 nav locations |
| `docs/aboutUs.html` | **Modify** — add "PRACTICE" to 3 nav locations |
| `docs/classes.html` | **Modify** — add "PRACTICE" to 3 nav locations |
| `docs/contact.html` | **Modify** — add "PRACTICE" to 3 nav locations |

---

## Technical Design

### Interval Definitions

| Turkish name | Semitones | Difficulty |
|---|---|---|
| Majör 3'lü | 4 | Easy, Medium, Hard |
| Tam 5'li | 7 | Easy, Medium, Hard |
| Oktav | 12 | Easy, Medium, Hard |
| Minör 3'lü | 3 | Medium, Hard |
| Tam 4'lü | 5 | Medium, Hard |
| Majör 6'lı | 9 | Medium, Hard |
| Minör 2'li | 1 | Hard |
| Majör 2'li | 2 | Hard |
| Artık 4'lü | 6 | Hard |
| Minör 6'lı | 8 | Hard |
| Minör 7'li | 10 | Hard |
| Majör 7'li | 11 | Hard |

Difficulty sets (semitone arrays):
- **Kolay**: `[4, 7, 12]`
- **Orta**: `[3, 4, 5, 7, 9, 12]`
- **Zor**: `[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]`

### Note / Frequency Model

Root MIDI note: random integer in `[48, 72]` (C3 = 48 to C5 = 72).

Direction: random — ascending (second note higher) or descending (second note lower). When descending, ensure the second note MIDI stays ≥ 24 (C2); if not, flip to ascending.

Frequency from MIDI: `440 * 2^((midi - 69) / 12)`.

### Web Audio API — ADSR Envelope

For each note:
1. Create `OscillatorNode` (type `"sine"`) and `GainNode`.
2. Connect: `oscillator → gain → audioCtx.destination`.
3. Apply gain envelope on `gain.gain`:
   - `setValueAtTime(0, t)`
   - `linearRampToValueAtTime(0.8, t + 0.01)` — Attack
   - `linearRampToValueAtTime(0.5, t + 0.12)` — Decay to Sustain
   - `setValueAtTime(0.5, t + 0.55)` — Sustain hold
   - `linearRampToValueAtTime(0, t + 0.85)` — Release
4. Oscillator: `start(t)`, `stop(t + 0.85)`.

Scheduling:
- Note 1 starts at `t = audioCtx.currentTime + 0.05`.
- Note 2 starts at `t + 1.0` (1 s gap keeps notes clearly distinct).
- After note 2 ends (`t + 1.0 + 0.85`), transition widget to `answering` state (use `setTimeout`).

### Widget State Machine

```
idle → [Çal clicked] → playing → [audio done] → answering → [answer chosen] → answered
                                                                                    ↓
                                                         [Sonraki clicked] → playing → …
                                             [Tekrar Çal] stays in answering / answered, replays same interval
```

States and enabled controls:

| State | Çal | Tekrar Çal | Sonraki | Choices |
|---|---|---|---|---|
| `idle` | ✓ | ✗ | ✗ | ✗ |
| `playing` | ✗ | ✗ | ✗ | ✗ |
| `answering` | ✗ | ✓ | ✗ | ✓ |
| `answered` | ✗ | ✓ | ✓ | ✗ (locked) |

Score: `{ correct: 0, total: 0 }` — persists until "Skoru Sıfırla" is clicked.

### `docs/js/ear-training.js` — Module Structure

```javascript
(function () {
  'use strict';

  var INTERVALS = [
    { semitones: 1,  name: "Minör 2'li" },
    { semitones: 2,  name: "Majör 2'li" },
    { semitones: 3,  name: "Minör 3'lü" },
    { semitones: 4,  name: "Majör 3'lü" },
    { semitones: 5,  name: "Tam 4'lü"   },
    { semitones: 6,  name: "Artık 4'lü" },
    { semitones: 7,  name: "Tam 5'li"   },
    { semitones: 8,  name: "Minör 6'lı" },
    { semitones: 9,  name: "Majör 6'lı" },
    { semitones: 10, name: "Minör 7'li" },
    { semitones: 11, name: "Majör 7'li" },
    { semitones: 12, name: "Oktav"      }
  ];

  var DIFFICULTY = {
    easy:   [4, 7, 12],
    medium: [3, 4, 5, 7, 9, 12],
    hard:   [1,2,3,4,5,6,7,8,9,10,11,12]
  };

  var widget = {
    audioCtx: null,
    state: 'idle',
    difficulty: 'easy',
    current: null,   // { semitones, name, rootMidi, ascending }
    score: { correct: 0, total: 0 },

    // DOM refs (populated in init)
    els: {},

    init: function () { /* cache DOM, bind events, renderChoices */ },
    getCtx: function () { /* lazy-create AudioContext */ },
    midiToHz: function (midi) { return 440 * Math.pow(2, (midi - 69) / 12); },
    playNote: function (hz, startTime) { /* oscillator + ADSR as above */ },
    playInterval: function () { /* schedule both notes, setTimeout → setState('answering') */ },
    generate: function () { /* pick random semitones from active difficulty, random root, random direction */ },
    renderChoices: function () { /* build chip buttons from active difficulty intervals */ },
    handleAnswer: function (semitones) { /* compare, update score, apply CSS, setState('answered') */ },
    resetScore: function () { /* zero score, update display */ },
    setDifficulty: function (level) { /* update difficulty, re-renderChoices, reset to idle */ },
    setState: function (s) { /* update this.state, toggle button disabled, clear feedback */ },
    updateScoreDisplay: function () { /* update text nodes for correct/total/percent */ }
  };

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    if (document.getElementById('ear-training-widget')) widget.init();
  });
}());
```

### `docs/practice.html` — Page Structure

Follows the exact same skeleton as existing pages:
1. Same `<head>` boilerplate (charset, viewport, CSS links, favicons, Google Fonts).
2. `<style>` block in `<head>` for widget-specific CSS (pattern from `index.html`'s testimonials CSS).
3. Mobile sidebar nav (`nicdark_navigation_5_sidebar_content`) with all 5 links.
4. Desktop header nav (`nicdark_navigation_5`) with all 5 links.
5. Hero/banner section (reuse the same `nicdark_bg_green` pattern with page title "Pratik").
6. Main content section: `<div id="ear-training-widget">` with all UI elements.
7. Footer with `nicdark_navigation_copyright` with all 5 links.
8. Script tags: `js/nicdark_plugins.js` then `js/ear-training.js`.

#### Widget HTML skeleton inside `practice.html`

```html
<section id="ear-training-widget" class="nicdark_container nicdark_clearfix">

  <!-- Difficulty selector -->
  <div class="et-difficulty-bar" role="group" aria-label="Zorluk seviyesi">
    <button class="et-diff-btn et-diff-btn--active" data-level="easy"  aria-pressed="true">Kolay</button>
    <button class="et-diff-btn"                     data-level="medium" aria-pressed="false">Orta</button>
    <button class="et-diff-btn"                     data-level="hard"   aria-pressed="false">Zor</button>
  </div>

  <!-- Score display -->
  <div class="et-score-bar">
    <span class="et-score-label">
      Doğru: <strong id="et-correct">0</strong> /
      Toplam: <strong id="et-total">0</strong>
      (<strong id="et-percent">0</strong>%)
    </span>
    <button id="et-reset-btn" class="et-action-btn et-action-btn--secondary">Skoru Sıfırla</button>
  </div>

  <!-- Play controls -->
  <div class="et-controls">
    <button id="et-play-btn"   class="et-action-btn et-action-btn--primary">Çal</button>
    <button id="et-replay-btn" class="et-action-btn" disabled>Tekrar Çal</button>
    <button id="et-next-btn"   class="et-action-btn" disabled>Sonraki</button>
  </div>

  <!-- Answer chips -->
  <div id="et-choices" class="et-choices" role="group" aria-label="Aralık seçenekleri">
    <!-- Populated by JS -->
  </div>

  <!-- Feedback -->
  <p id="et-feedback" class="et-feedback" aria-live="polite" aria-atomic="true"></p>

</section>
```

#### Widget CSS (inside `<style>` in `<head>`)

Key rules:
```css
#ear-training-widget { max-width: 640px; margin: 40px auto; padding: 20px; }
.et-difficulty-bar { display: flex; gap: 8px; margin-bottom: 20px; }
.et-diff-btn { padding: 8px 20px; border: 2px solid #e8a317; border-radius: 3px;
               background: none; cursor: pointer; font-size: 14px; transition: background .2s, color .2s; }
.et-diff-btn--active { background: #e8a317; color: #fff; }
.et-score-bar { display: flex; align-items: center; justify-content: space-between;
                margin-bottom: 24px; flex-wrap: wrap; gap: 8px; }
.et-controls { display: flex; gap: 12px; margin-bottom: 32px; flex-wrap: wrap; }
.et-action-btn { padding: 12px 28px; border-radius: 3px; border: none; cursor: pointer;
                 font-size: 16px; min-height: 44px; min-width: 44px; transition: opacity .2s; }
.et-action-btn--primary { background: #e8a317; color: #fff; }
.et-action-btn--secondary { background: none; border: 2px solid #ccc; }
.et-action-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.et-choices { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 24px; }
.et-chip { padding: 10px 18px; border: 2px solid #ccc; border-radius: 24px;
           background: none; cursor: pointer; font-size: 15px; min-height: 44px;
           transition: border-color .15s, background .15s; }
.et-chip:disabled { cursor: not-allowed; }
.et-chip--correct { border-color: #4caf50; background: #e8f5e9; color: #2e7d32; }
.et-chip--wrong   { border-color: #f44336; background: #ffebee; color: #c62828; }
.et-chip--flash   { animation: etFlash .6s ease; }
@keyframes etFlash { 0%,100% { border-color:#4caf50; background:#e8f5e9; }
                     50% { border-color:#81c784; background:#c8e6c9; } }
.et-feedback { font-size: 18px; font-weight: bold; min-height: 28px; text-align: center; }
.et-feedback--correct { color: #4caf50; }
.et-feedback--wrong   { color: #f44336; }
```

### Navigation Updates

In each of the 4 pages (`index.html`, `aboutUs.html`, `classes.html`, `contact.html`), add `<li><a href="practice.html">PRACTICE</a></li>` to three locations:

1. **Mobile sidebar** — inside `<div class="nicdark_navigation_5_sidebar"><ul>`, after the CONTACT `<li>`.
2. **Desktop header** — inside `<div class="nicdark_navigation_5 ..."><ul>`, after the CONTACT `<li>`.
3. **Footer copyright** — inside `<div class="nicdark_navigation_copyright"><ul>`, after the CONTACT `<li>`.

---

## Implementation Steps

### Step 1 — Create `docs/js/ear-training.js`

Implement the full `widget` object inside an IIFE (`(function(){'use strict'; ... }());`), following the structure in the Technical Design section above. Key behaviours to implement:

1. **`init()`**: Cache all DOM element refs into `this.els`. Bind click handlers: difficulty buttons, play, replay, next, reset score, and delegated choice clicks on `#et-choices`. Call `renderChoices()`.

2. **`getCtx()`**: Lazily create `this.audioCtx = new (window.AudioContext || window.webkitAudioContext)()`. If the context is in `"suspended"` state, call `ctx.resume()`. Return the context.

3. **`playNote(hz, startTime)`**: Create `OscillatorNode` (type `"sine"`) and `GainNode`. Wire them to `audioCtx.destination`. Schedule ADSR gain on `gain.gain` with the values from the Technical Design. Schedule oscillator `start(startTime)` and `stop(startTime + 0.85)`.

4. **`generate()`**: Pick a random semitone count from `DIFFICULTY[this.difficulty]`. Look up the name in `INTERVALS`. Pick a random `rootMidi` in `[48, 72]`. Pick a random boolean `ascending`. If descending and `rootMidi - semitones < 24`, flip to ascending. Store as `this.current`.

5. **`playInterval()`**: Call `generate()` (if `state === 'idle'` or triggered by "Sonraki") or reuse `this.current` (if "Tekrar Çal"). Compute `note1Hz` and `note2Hz` from `current`. Call `playNote` for both with a 1-second gap. Use `setTimeout((total_audio_duration + 50ms buffer), () => setState('answering'))`.

6. **`renderChoices()`**: Clear `#et-choices`. For each semitone in `DIFFICULTY[this.difficulty]`, find the interval name and create a `<button class="et-chip">` with `data-semitones` attribute. Append to `#et-choices`.

7. **`handleAnswer(semitones)`**: Increment `score.total`. If `semitones === current.semitones`: increment `score.correct`, add `et-chip--correct` to the clicked chip, show "✓ Doğru!" feedback. Else: add `et-chip--wrong` to clicked chip, find the correct chip and add `et-chip--flash`, show "✗ Yanlış! Doğru: [name]" feedback. Call `updateScoreDisplay()` and `setState('answered')`.

8. **`setState(s)`**: Set `this.state = s`. Derive button disabled states per the state machine table. Clear choice chip state classes when transitioning to `answering`. Clear feedback text when entering `playing`.

9. **"Çal" click handler**: If `state === 'idle'`, call `generate()` then `playInterval()`. Set `state = 'playing'`.

10. **"Tekrar Çal" click handler**: If `state === 'answering'` or `'answered'`, call `playInterval()` without regenerating — `generate()` is skipped (use same `this.current`). Temporarily disable choices while playing; restore on completion.

11. **"Sonraki" click handler**: Clear chip classes, `generate()`, `setState('playing')`, `playInterval()`.

12. **"Skoru Sıfırla" click handler**: Reset `score` to `{correct: 0, total: 0}`. Call `updateScoreDisplay()`.

13. **Difficulty button handler**: For each `.et-diff-btn`, on click update `aria-pressed` attributes, set `this.difficulty`, call `renderChoices()`, call `setState('idle')`, reset feedback.

### Step 2 — Create `docs/practice.html`

Copy the full boilerplate from `docs/index.html` (DOCTYPE, `<head>` with same CSS/font links and favicons, identical mobile sidebar markup, identical desktop header markup, identical footer markup).

Adjust:
- `<title>`: "Practice — Mike Askew School of Music"
- `<meta name="description">`: "Kulak eğitimi aralık tahmini pratiği"
- In the `<head>` `<style>` block: paste all widget CSS rules listed in Technical Design.
- Hero section: use same green banner pattern with heading "Kulak Eğitimi Pratiği" and subtitle text.
- Main body: include the widget HTML from Technical Design inside `<div class="nicdark_section nicdark_padding_40 nicdark_box_sizing_border_box">` wrapper.
- Navigation in all 3 locations: all 5 links (HOME, ABOUT SCHOOL, CLASSES, CONTACT, PRACTICE — with `href="practice.html"` as `#` or current page indicator consistent with the pattern used in other pages where the current page link is `href="#"`).
- Script tags at end of `<body>`: `js/nicdark_plugins.js` then `js/ear-training.js`.

### Step 3 — Update Navigation in Existing Pages

For each of the four existing pages, find and update the 3 navigation `<ul>` blocks:

**`docs/index.html`** — line numbers approx:
- Mobile sidebar: after line 117 (CONTACT `<li>`)
- Desktop header: after line 148 (CONTACT `<li>`)
- Footer copyright: after line 1061 (CONTACT `<li>`)

**`docs/aboutUs.html`**:
- Mobile sidebar: after the `<li><a href="contact.html">CONTACT</a></li>` in `nicdark_navigation_5_sidebar`
- Desktop header: after the same in `nicdark_navigation_5`
- Footer copyright: after the same in `nicdark_navigation_copyright`

**`docs/classes.html`** and **`docs/contact.html`**: same pattern.

Insert in each location:
```html
<li><a href="practice.html">PRACTICE</a></li>
```

### Step 4 — Verify and Polish

- Open `practice.html` in a browser (e.g., via `python3 -m http.server` from `docs/`).
- Test Easy mode: click Çal, hear two notes, select an interval chip, verify correct/wrong visual feedback.
- Test Tekrar Çal — same notes should replay.
- Test Sonraki — new interval generated, chips reset.
- Test Orta and Zor difficulty switches — chip count changes, score persists.
- Test Skoru Sıfırla — resets to 0/0.
- Verify mobile layout: chips should wrap, touch targets ≥ 44px.
- Verify navigation links work from all 4 existing pages to `practice.html` and back.

---

## Validation Strategy

### Manual Functional Tests

| # | Scenario | Expected |
|---|---|---|
| 1 | Page load | Widget shows Çal button enabled, Tekrar Çal and Sonraki disabled, Easy difficulty active, 0/0 score |
| 2 | Click Çal | Two distinct tones play in sequence, all buttons disabled during playback; chips appear and are enabled after playback |
| 3 | Select correct answer | Chip turns green with ✓, feedback shows "Doğru!", score increments, Sonraki enabled |
| 4 | Select wrong answer | Selected chip red, correct chip flashes green, feedback shows interval name, score total increments only |
| 5 | Tekrar Çal | Same two notes replay; choices temporarily disabled during replay |
| 6 | Sonraki | New interval generated, chips reset to default, playback starts |
| 7 | Difficulty change mid-session | Chip count changes, score preserved, widget resets to idle |
| 8 | Skoru Sıfırla | Score resets to 0/0 |
| 9 | All 4 existing pages | "PRACTICE" link appears in header, sidebar, and footer nav; clicking navigates to practice.html |
| 10 | Ascending / Descending | Listening reveals intervals played in both directions across multiple rounds |
| 11 | Mobile (375px) | Chips wrap, all tap targets ≥ 44×44px, no horizontal overflow |

### Browser Compatibility

Verify in at least: Chrome (latest), Firefox (latest), Safari (latest on macOS/iOS). Web Audio API is universally supported in evergreen browsers.

---

## Risks and Mitigations

| Risk | Mitigation |
|------|-----------|
| Autoplay policy blocks AudioContext creation | AudioContext created inside the Çal button click handler — this is a user gesture and is always permitted |
| Suspended AudioContext after tab switch | Call `ctx.resume()` in `getCtx()` before any scheduling |
| Audio scheduling race (setState called before audio ends) | Use `setTimeout` keyed to total audio duration + 50 ms buffer; do not rely on `ended` events which can be unreliable across browsers |
| Notes overlap if user clicks Çal rapidly | Çal button is disabled during `playing` state |
| Root note + interval goes out of audible/pleasant range | Descending direction check: if `rootMidi - semitones < 24`, flip to ascending; C3–C5 range keeps notes comfortably audible |
| Navigation inconsistency (some pages use `Classes.html` vs `classes.html` case) | Only add the new `<li>` after the existing CONTACT entry; do not change existing hrefs to avoid breaking changes |

---

## Success Criteria

1. `docs/practice.html` exists and loads without console errors.
2. Web Audio API plays two distinct tones on Çal.
3. Correct answer → green chip + score increment. Wrong answer → red chip + correct chip flash.
4. Tekrar Çal replays same interval. Sonraki generates new interval.
5. All three difficulty levels display the correct number of interval chips (3 / 6 / 12).
6. Skoru Sıfırla resets the display.
7. "PRACTICE" navigation link appears in all three nav locations on all four existing pages and links correctly to `practice.html`.
8. Widget is usable on mobile (no overflow, adequate touch targets).
