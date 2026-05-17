# Plan: Modernize Homepage Hero Section

Relates to #75

---

## 1. Problem Statement

The current hero section in `static/index.html` (lines 127–185) uses a full-width background image with a dark overlay and a single-column text block. It drives a typing animation (via the jQuery Typed plugin) that cycles through instrument names: Guitar, Piano, Bass, Drums, Ukulele.

**Current behavior:**
- Single-column layout with 500px top/bottom padding
- Full-width background image (`img/parallax/img32.jpg`) with `nicdark_bg_greydark_alpha_gradient_5` overlay
- Typing animation cycling instrument names (jQuery `.typed()` plugin)
- Two ghost outline CTA buttons: "ABOUT SCHOOL" and "CLASSES"
- No "Deneme Dersi Al" (trial booking) CTA

**Expected behavior:**
- Split-screen layout: left panel holds headline + copy + CTAs; right panel holds a music/instructor image
- Subtle gradient background instead of heavy dark parallax overlay
- Typing animation removed; replaced with CSS entrance animation (fade-in + subtle translateY) on the headline
- Primary CTA: "Deneme Dersi Al" (links to `contact.html`); secondary CTAs: "Dersler" (classes) and "İletişim" (contact)
- Responsive: stacks vertically at ≤767px
- All existing navigation, footer, and downstream page sections remain untouched

---

## 2. Proposed Approach

### Strategy: Targeted in-place replacement of the hero HTML block + appended SCSS block

Replace only the hero `<div>` block in `static/index.html` (the section that starts at the background-image div, lines ~127–185). Write new styles as a clearly delimited block at the end of `static/css/nicdark_style.scss`. Remove the two lines of typed-plugin init JS in `static/js/nicdark_plugins.js`.

**Why this approach:**
- The rest of the page (navigation, Hello section, Features, etc.) is unchanged — minimal blast radius
- Appending SCSS avoids touching existing utility classes that many other pages depend on
- The typed CSS (lines 730–739 in SCSS) can stay in place harmlessly once the JS init is removed; its selector (`.typed-cursor`, `.nicdark_typed`) will simply never render. This avoids touching minified-per-line SCSS that is error-prone to edit in-line.
- No new JS file needed; CSS transitions handle all micro-interactions

**Alternative considered:** full theme rewrite using Flexbox everywhere — rejected because it would require touching all pages and risks breaking existing grid utility classes.

---

## 3. Technical Design

### Files to Modify

| File | Change |
|------|--------|
| `static/index.html` | Replace hero section (lines 127–185) with split-screen markup |
| `static/css/nicdark_style.scss` | Append new `.hero-split` block; also append compiled CSS to `nicdark_style.css` |
| `static/js/nicdark_plugins.js` | Remove/comment the `.nicdark_typed()` init block (lines ~83–91) |

No new files are created. No changes to any other HTML page.

---

### 3.1 HTML Change — `static/index.html`

Remove the existing hero section (from the comment `<!-- opening background-image div -->` through the `nicdark_height_250` spacer at the end, approximately lines 127–185) and replace with:

```html
<!--START HERO SPLIT-->
<section class="hero-split">
    <div class="hero-split__left">
        <div class="hero-split__content">
            <span class="hero-split__eyebrow">Mike Askew School of Music</span>
            <h1 class="hero-split__headline">
                Affordable,<br>Private Music Lessons
            </h1>
            <p class="hero-split__subline">
                50+ years of experience. 1-on-1 lessons tailored to your goals.
            </p>
            <div class="hero-split__ctas">
                <a href="contact.html" class="hero-split__btn hero-split__btn--primary">
                    Deneme Dersi Al
                </a>
                <a href="classes.html" class="hero-split__btn hero-split__btn--secondary">
                    Dersler
                </a>
                <a href="contact.html" class="hero-split__btn hero-split__btn--secondary">
                    İletişim
                </a>
            </div>
        </div>
    </div>
    <div class="hero-split__right" aria-hidden="true">
        <div class="hero-split__image-wrap">
            <img
                src="img/parallax/mike1.jpg"
                alt="Mike Askew teaching guitar"
                class="hero-split__image"
            >
        </div>
    </div>
</section>
<!--END HERO SPLIT-->
```

**Notes:**
- The section tag is semantic and does not use `nicdark_section` (to avoid `width:100%; float:left` interfering with Flexbox)
- `aria-hidden="true"` on the image column is correct since the image is decorative (instructor is introduced in the Hello section below)
- `img/parallax/mike1.jpg` already exists in the repo and shows the instructor

---

### 3.2 CSS Change — `static/css/nicdark_style.scss`

Append the following block at the very end of the file (after all existing rules):

```scss
/* ================================================================
   HERO SPLIT — Issue #75
   ================================================================ */

.hero-split {
    display: flex;
    min-height: 100vh;
    overflow: hidden;
}

/* LEFT — content panel */
.hero-split__left {
    flex: 1 1 55%;
    display: flex;
    align-items: center;
    padding: 120px 80px 80px 80px;
    box-sizing: border-box;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
    position: relative;
}

.hero-split__left::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(206,178,141,0.08) 0%, transparent 60%);
    pointer-events: none;
}

.hero-split__content {
    position: relative;
    z-index: 1;
    animation: hero-fade-in 0.9s ease both;
}

@keyframes hero-fade-in {
    from { opacity: 0; transform: translateY(28px); }
    to   { opacity: 1; transform: translateY(0); }
}

.hero-split__eyebrow {
    display: inline-block;
    font-size: 12px;
    font-family: 'Open Sans', sans-serif;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #ceb28d;
    margin-bottom: 20px;
    opacity: 0;
    animation: hero-fade-in 0.7s 0.2s ease forwards;
}

.hero-split__headline {
    font-family: 'Amaranth', sans-serif;
    font-size: 56px;
    line-height: 1.1;
    color: #ffffff;
    font-weight: 700;
    margin: 0 0 24px 0;
    opacity: 0;
    animation: hero-fade-in 0.7s 0.35s ease forwards;
}

.hero-split__subline {
    font-family: 'Open Sans', sans-serif;
    font-size: 18px;
    line-height: 1.7;
    color: rgba(255,255,255,0.75);
    margin: 0 0 40px 0;
    max-width: 440px;
    opacity: 0;
    animation: hero-fade-in 0.7s 0.5s ease forwards;
}

.hero-split__ctas {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    opacity: 0;
    animation: hero-fade-in 0.7s 0.65s ease forwards;
}

/* Buttons */
.hero-split__btn {
    display: inline-block;
    font-family: 'Open Sans', sans-serif;
    font-size: 14px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 1px;
    padding: 14px 28px;
    border-radius: 3px;
    text-decoration: none;
    transition: background-color 0.25s ease, color 0.25s ease, transform 0.18s ease, box-shadow 0.25s ease;
}

.hero-split__btn:hover {
    transform: translateY(-2px);
}

.hero-split__btn--primary {
    background-color: #e8a317;
    color: #ffffff;
    border: 2px solid #e8a317;
}

.hero-split__btn--primary:hover {
    background-color: #d4921a;
    border-color: #d4921a;
    box-shadow: 0 6px 20px rgba(232,163,23,0.4);
    color: #ffffff;
}

.hero-split__btn--secondary {
    background-color: transparent;
    color: rgba(255,255,255,0.85);
    border: 2px solid rgba(255,255,255,0.4);
}

.hero-split__btn--secondary:hover {
    background-color: rgba(255,255,255,0.08);
    border-color: rgba(255,255,255,0.7);
    color: #ffffff;
}

/* RIGHT — image panel */
.hero-split__right {
    flex: 1 1 45%;
    position: relative;
    overflow: hidden;
}

.hero-split__image-wrap {
    position: absolute;
    inset: 0;
}

.hero-split__image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center top;
    display: block;
    transform: scale(1.03);
    transition: transform 6s ease;
}

.hero-split:hover .hero-split__image {
    transform: scale(1.0);
}

/* Diagonal overlay on image side for visual cohesion */
.hero-split__right::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(to right, rgba(15,52,96,0.55), transparent 50%);
    pointer-events: none;
}

/* ---- RESPONSIVE: stack vertically ≤767px ---- */
@media (max-width: 767px) {
    .hero-split {
        flex-direction: column;
        min-height: auto;
    }

    .hero-split__left {
        flex: none;
        padding: 100px 30px 50px 30px;
    }

    .hero-split__headline {
        font-size: 34px;
    }

    .hero-split__subline {
        font-size: 16px;
        max-width: 100%;
    }

    .hero-split__right {
        flex: none;
        height: 280px;
    }

    .hero-split__image-wrap {
        position: relative;
        height: 100%;
    }

    .hero-split__image {
        transform: none;
    }

    .hero-split:hover .hero-split__image {
        transform: none;
    }
}
/* ================================================================ */
```

After editing the SCSS, **recompile** to `nicdark_style.css`:
```bash
sass static/css/nicdark_style.scss static/css/nicdark_style.css --style expanded --source-map
```

---

### 3.3 JS Change — `static/js/nicdark_plugins.js`

Locate and remove (or comment out) the typed animation block. Currently around lines 83–91:

```js
// REMOVE this block:
$(".nicdark_typed").typed({
    stringsElement: $('.nicdark_typed_strings'),
    typeSpeed: 200,
    backDelay: 1000,
    loop: true,
    contentType: 'html',
    loopCount: false
});
```

The typed plugin library itself (bundled earlier in the same file, marked `/*****START TYPED*****/ … /*****/`) can remain — it is inert without the init call and removing it risks line-count mismatch with the source map.

---

### 3.4 Integration Points

The hero section sits inside `.nicdark_site_fullwidth.nicdark_site_fullwidth_boxed`. The new `<section class="hero-split">` replaces the old `<div>` pair that contained the background image and showcase. The surrounding `.nicdark_site_fullwidth_boxed` constrains max-width; if it applies a `max-width`, verify that the split-screen still fills the viewport. If `.nicdark_site_fullwidth_boxed` limits width, add `width: 100%` to `.hero-split` and ensure it escapes the boxed container, or keep it inside and remove `min-height: 100vh` in favor of a fixed height (e.g., `min-height: 640px`).

Check the SCSS for `.nicdark_site_fullwidth_boxed`:
```bash
grep -n "nicdark_site_fullwidth_boxed" static/css/nicdark_style.scss
```
Adjust `.hero-split` accordingly if a `max-width` is found.

---

## 4. Dependencies

- No new libraries or packages — uses only CSS3 features (Flexbox, `object-fit`, `@keyframes`) available in all modern browsers
- SASS compiler (`npm install -g sass` or equivalent) required to recompile SCSS to CSS — if SASS is unavailable, write CSS changes directly to `static/css/nicdark_style.css` instead, after the existing rules
- `static/img/parallax/mike1.jpg` must exist (it does — confirmed in codebase exploration)
- No backend dependencies

---

## 5. Risks and Mitigations

| Risk | Likelihood | Mitigation |
|------|-----------|------------|
| `.nicdark_site_fullwidth_boxed` `max-width` constrains hero to less than viewport width | Medium | Read the class's CSS before implementing; if present, either set hero to escape the box with negative margins or use `min-height: 640px` instead of `100vh` |
| `object-fit: cover` not supported in very old IE | Low | Site already targets modern browsers only; acceptable degradation |
| Typed plugin init removal causes JS error if the selector no longer exists | None — jQuery `.typed()` on a zero-match set is silent | No mitigation needed |
| Hero image (`mike1.jpg`) is portrait-oriented and crops poorly | Low | `object-position: center top` keeps the face visible; adjust if needed |
| Recompiling SCSS fails due to SASS version | Low | Fall back to editing `nicdark_style.css` directly with the new block appended |
| Losing the old parallax hero image (`img32.jpg`) reduces visual energy | Low | The diagonal overlay + subtle hero-image zoom animation compensates |

---

## 6. Acceptance Criteria

- [ ] Hero section displays as a horizontal split on desktop (≥768px): content on the left, image on the right
- [ ] Left panel has a dark gradient background (`#1a1a2e` → `#0f3460`) with the primary color (`#ceb28d`/`#e8a317`) used as accents
- [ ] Right panel shows `mike1.jpg` filling the panel via `object-fit: cover`
- [ ] Headline text "Affordable, Private Music Lessons" is visible in white at ≥48px on desktop
- [ ] Primary "Deneme Dersi Al" button is amber/orange (`#e8a317`) and links to `contact.html`
- [ ] Secondary "Dersler" and "İletişim" buttons use the outline ghost style and link to `classes.html` and `contact.html` respectively
- [ ] All three buttons show a `translateY(-2px)` lift on hover with appropriate color transitions
- [ ] Hero content (eyebrow, headline, subline, CTAs) fade in sequentially on page load via CSS animation
- [ ] Typing animation cursor and cycling text are gone (no `.typed-cursor` or `.nicdark_typed` elements visible)
- [ ] On mobile (≤767px) the layout stacks vertically: content panel first, image panel (fixed height 280px) below
- [ ] All existing page sections below the hero (Hello, Features, Our Classes, Numbers, Prices, Contact, Footer) remain visually unchanged
- [ ] Navigation links (desktop header, mobile sidebar, footer) continue to work correctly
- [ ] No JavaScript errors in the browser console on page load
- [ ] Site tested in Chrome, Firefox, and Safari latest
