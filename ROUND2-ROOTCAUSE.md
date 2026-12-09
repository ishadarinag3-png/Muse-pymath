# Round-2 root-cause investigation — PyMath defects (c), breadcrumb regression, (4)

**Role:** Worker A — root-cause investigator. Investigation only; no source
file under `src/` was modified, nothing was pushed, no live browser check
was run, Phase C was not started, the civil-law site was not touched.
**Source examined:** `~/workspace/your_files/pymath-source/` (round-1 fix
already in it; `src/components/LessonPage.tsx` is the round-1 file).
**Live evidence under investigation:** browser check 2026-12-09 02:31–02:38
IST on main `beffcd99`, viewport 1920×1000.

## Verdicts (one line each)

1. **Defect (c) — CONFIRMED, real mechanism found.** The standing
   hypothesis ("a heading exactly at the top, `top == 0`, does not count")
   is **wrong as stated**: the code already includes `top == 0`
   (`LessonPage.tsx:119`, `<= 0`). The real mechanism is a **zero-tolerance
   threshold applied to the section *container's* border-box top, combined
   with live scroll positions that never land on the exact boundary** — a
   heading that looks "at the top" sits a few px to ~one wheel notch below
   the viewport top edge, and the container top is only 23 px above its
   heading, so the container top is still positive and the previous section
   wins. The jsdom tests used exact-boundary geometry (section top exactly
   0), which live essentially never produces.
2. **Breadcrumb regression — CONFIRMED, primary mechanism found.**
   Leaving via the breadcrumb Dashboard link overwrites the saved position
   with `{section: "top", y: ≈0}` **before the navigation even happens**:
   the breadcrumb sits at the top of the article, off-screen once the
   learner has scrolled down, so reaching/clicking it requires scrolling
   the page back to the top, and the auto-save faithfully records that
   top-of-page scroll. The sidebar link needs no such scroll (fixed
   sidebar, always visible), so the position survives. A second, latent
   race (document-shrink clamp scroll event vs. the passive-effect
   cleanup) exists in the code and must also be closed, but it cannot
   explain the breadcrumb-vs-sidebar difference because it applies to both
   links equally.
3. **(4) "Continue learning" — SEPARATE bug, NOT the same root cause as
   (1).** The `nextLesson` rule in `Dashboard.tsx:100-102` prefers
   `state.last` whenever that lesson is unmastered, and never looks at the
   manual completed mark or at "first incomplete". It must **not** be fixed
   in this round without an owner decision on the intended rule
   (resume-last vs. first-incomplete), because the current behaviour may be
   the intended "resume where you left off" semantics.
4. **Must NOT change:** the reset fix (e) and exact-position restore —
   both verified live. See §6.

---

## 1. Defect (c): "Stopped in …" names the PREVIOUS section

### 1.1 What the code actually measures

`nearestSectionId()` — `src/components/LessonPage.tsx:114-122`:

```ts
function nearestSectionId(): string {
  let section = "top";
  for (const id of SECTION_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.getBoundingClientRect().top <= 0) section = id;
  }
  return section;
}
```

Two facts that kill the standing hypothesis:

- The comparison is `<= 0`, **not** `< 0`. A section top of exactly `0`
  **does** count. The literal hypothesis ("`top <= 0` strictly" / "top ==
  0 does not count") is false on the face of the code.
- `getElementById(id)` returns the **`<section>` container**, not the
  `<h2>` heading the user sees. Every lesson section is
  `<section className="panel lesson-section" id="…">` with the `<h2>` as
  (or inside) its first child (`LessonPage.tsx:681,686,715,753,757,783`,
  and `PracticeAssessment` at `:269,:291`).

### 1.2 The 23 px offset (from the shipped CSS — decisive)

`src/styles/index.css` (minified single line; verified by grep):

- `h1,h2,h3,p,figure{margin:0}` — headings have **no** margins.
- `.lesson-section,.lab-panel{padding:22px;margin:0 0 15px;scroll-margin-top:16px}`
- `.panel{background:var(--surface);border:1px solid var(--line);…}`
  — 1 px border.
- No `position:sticky` anywhere in `index.css`/`math.css` (reviewer
  already verified this); the topbar is in-flow, so the viewport top is
  the content top. No `scroll-padding` anywhere.

Therefore, on desktop (viewport 1920×1000, live check):

> **heading top = section container top + 23 px** (1 px border + 22 px
> padding-top). On ≤580 px screens the offset is 14 px (13 px padding +
> 1 px border).

(The `try-python` and `assessment` headings sit inside a
`<div className="split wrap">`, but that div is the section's first child
and its top is the section's content-box top, so the same ≈23 px holds to
within a couple of px. `revision` is an `<h3>` inside `connection-ai` and
is not involved in the three live cases.)

So the rule `container.top <= 0` is equivalent to
**`heading.top <= 23 px`**: a section is named once its heading is within
23 px below the viewport top edge, or above it. The failure band is
**heading top ∈ (23 px, …]**, i.e. **container top ∈ (0, …]**.

### 1.3 The real mechanism

Live scroll positions are **never exact**. A learner (or a browser agent)
scrolling a heading to "the top" lands it anywhere from a fraction of a
px to ~one wheel notch (≈100 px in Chrome) below the top edge — the
residual depends on wheel/trackpad granularity and on where the scroll
stopped, not on section boundaries. Whenever the heading lands **more
than 23 px below the top edge**, the container top is still positive, the
`<= 0` test fails, and the previous section — whose container top is
already ≤ 0 — wins. All three live cases are exactly this:

| Live observation | Geometry at save time |
|---|---|
| "Worked example" at top → "Stopped in Understand the idea" | `worked` container top > 0 (heading > 23 px below edge), `understand` top ≤ 0 |
| "Try the idea in Python" at top → "Stopped in Worked example" | `try-python` container top > 0, `worked` top ≤ 0 |
| "Assessment" at top → "Stopped in Practice" | `assessment` container top > 0, `practice` top ≤ 0 |

And "correct only once a heading is scrolled just past the top edge" is
consistent: once the heading top goes negative, the container top is
certainly ≤ 0. The tester's coarse scroll steps (≈100 px wheel notches)
jumped over the narrow 0–23 px band where the rule is already correct, so
they perceived the boundary as being at the top edge itself.

Contributing factors, in order of importance:

1. **Zero-tolerance threshold** (`<= 0` on the container top) with no
   allowance for the heading landing a few px below the edge. This is the
   root cause.
2. **Container-vs-heading offset of only 23 px.** The rule measures
   something 23 px above what the user is looking at, so a heading that
   is "at the top" to a human is routinely 24–100 px below the edge and
   fails the test.
3. **`scroll-margin-top:16px` on `.lesson-section`.** If the live agent
   positioned a section with `scrollIntoView()` on the *section* element,
   the browser lands the section's border-box top at **+16 px** (the
   scroll margin), which fails `<= 0` outright — heading 39 px below the
   edge. (Scrolling the *heading* into view would land at 0 and pass;
   which element the agent scrolled could not be determined from the
   report, but the +16 px landing is a live-plausible geometry the tests
   must cover.)
4. **Fractional/sub-pixel scroll positions.** Live `scrollY` is fractional
   (smooth scrolling, trackpads, devicePixelRatio scaling); a heading
   visually exactly at the top can report container top `+0.4 px` and
   fail. This alone explains failures at the boundary even for a careful
   scroller; the wheel-granularity cases (tens of px) explain the 3/3
   rate.

What it is **not**:

- Not the `top == 0` hypothesis (the code includes 0).
- Not the old midpoint rule: that named the **next** section; live names
  the **previous** one. The direction of the error changed, which also
  rules out a stale deploy still running the old rule. (A direct check of
  the live bundle's JS was not possible — the text fetch of the Pages site
  exposes the rendered page, not the asset URLs — but the error direction
  is sufficient evidence the live code is the new `<= 0` rule.)
- Not a Dashboard rendering issue: the Dashboard renders the stored
  section verbatim (`Dashboard.tsx:114-115`, `SECTION_LABELS` +
  `positionFor`), so the wrong value was already stored.
- Not the restore/`restoringRef` path: the swallowed scroll event only
  affects the first scroll after a mount-with-restore, and the live
  repro lesson was opened fresh (no saved position → restore returns
  early, `LessonPage.tsx:424-430`).

### 1.4 Why the round-1 jsdom tests missed it

`tools/test-defect1-section-label.mjs` — the fake geometry is
**exact-boundary geometry**:

- `SECTION_HEIGHT = 300`, `HEADER_OFFSET = 600`, `FAKE_INNER_HEIGHT = 1000`.
- `installFakeLayout` gives each section `top = HEADER_OFFSET + index*300 - scrollY`.
- Cases scroll to exactly `TOP.worked` (1200), `TOP["try-python"]` (1500),
  `TOP.practice` (1800), `TOP.assessment` (2100) — so the target section's
  container top is **exactly 0** in every "at top" case, and −100 in D1f.
- The test therefore only ever exercises container tops of **exactly 0**
  or **≤ −100**. It never exercises the live failure band
  **container top ∈ (0, ~77 px]** — a section whose top is a fraction of
  a px to a few tens of px *below* the viewport top.

In other words the test validated the rule at the one geometry where the
rule is correct by construction, and never at the geometries live
actually produces. (Reviewer note §9.1 in `REVIEW-defects-fix.md` flagged
a related geometry gap for D1d under the *old* rule; the same class of gap
— exact vs. live geometry — is what let the *new* rule through.)

### 1.5 Exact live-faithful geometry the new regression tests must encode

The tests must place section tops **inside the live failure band**, not on
its edge. Let `C` = the target section's container `top`
(`getBoundingClientRect().top`), `H` = its heading's top (`H = C + 23` on
desktop, `C + 14` on ≤580 px). All of the following must name the target
section (not the previous one):

| Case | Container top `C` | Heading top `H` | What it models |
|---|---|---|---|
| R2-1a | **+1 px** | +24 px | Sub-pixel/fractional landing: heading visually exactly at the top, container top a fraction above 0. Also use `+0.5 px` in one variant. |
| R2-1b | **+16 px** | +39 px | `scrollIntoView()` on the section element landing on `scroll-margin-top:16px`. |
| R2-1c | **+40 px** | +63 px | Coarse wheel step landing the heading ~60 px below the edge. |
| R2-1d | **+77 px** | +100 px | One full wheel notch (~100 px) of heading offset — the outer edge of "visually at the top". |

Plus a **negative control** that bounds the tolerance from above:

| Case | Container top `C` | Heading top `H` | Must name |
|---|---|---|---|
| R2-1e | **+150 px** | +173 px | The **previous** section — a heading 173 px down the viewport is not "at the top", and an unbounded tolerance would overreach. |

**Justification of the numbers from the live evidence.** The evidence
bounds the failure band as: headings "at the top" failed 3/3, and the
rule is already correct for `H ≤ 23 px`, so the failures had
`H ∈ (23, ~100] px` — i.e. `C ∈ (0, ~77] px`. The upper end (~100 px
heading offset) is one Chrome wheel notch, the coarsest step a human
scroll produces; the lower end (+1 px) is the sub-pixel case. The tests
must therefore assert correct naming across the whole `C ∈ [+1, +77]`
band. The fix's tolerance constant itself is the implementer's choice
(see §5), but any tolerance below +40 px on the container top leaves the
scroll-margin landing (R2-1b) and ordinary wheel landings (R2-1c) broken,
and any tolerance above +77 px contradicts the negative control — so the
tests pin the acceptable range to **+40 px ≤ tolerance ≤ +77 px** on the
container top (equivalently +63 px to +100 px on the heading).

Also required: re-run the old D1a–D1f cases unchanged (exact 0 and −100
must still pass), and keep a case with the heading *just past* the top
edge (container top −1 px) passing, so the fix does not regress the
already-correct band.

---

## 2. Breadcrumb regression: leaving via the breadcrumb destroys the position

### 2.1 The destructive write (exact)

The only code that writes a reading position is the auto-save effect,
`src/components/LessonPage.tsx:486-575`. The destructive write is:

```
update(recordPosition(stateRef.current, lessonId, "top", y≈0, Date.now()))
```

reached as `saveNow` (`LessonPage.tsx:495-500`)
← `saveThrottled` (`:501-521`) ← `onScroll` (`:533-547`)
← a `window` `scroll` event while the lesson page is at (or near)
`scrollY = 0` with no section started, so `nearestSectionId()` returns
`"top"`. It is persisted to localStorage by the provider's save-on-change
effect (`src/lib/progress.tsx:455-460`, key `"py-math-academy.v1"`).
The Dashboard then reads it verbatim (`Dashboard.tsx:114-115`) and shows
"Stopped in Top of the lesson"; Continue restores to `y ≈ 0`, i.e. the
top. This matches the live report exactly (position destroyed, Dashboard
line, Continue at the top — reproduced twice).

### 2.2 Breadcrumb path vs. sidebar path, line by line

**Breadcrumb Dashboard link** — `LessonPage.tsx:565-566`, inside the
lesson article:

```tsx
<nav className="breadcrumbs" aria-label={…}>
  <Link to="/">{label("Dashboard", "ਡੈਸ਼ਬੋਰਡ")}</Link>
```

**Sidebar Dashboard link** — `Layout.tsx:274-283`, inside the persistent
`<aside class="sidebar">` (link defined in `NAV_GROUPS`,
`Layout.tsx:52-58`, `to: "/"`):

```tsx
<NavLink key={to} end={to === "/"} className="nav-link" to={to}
  onClick={() => setNavOpen(false)}>
```

Both are React Router links to `/`; both trigger the same navigation, the
same `LessonReader` unmount, the same Layout route-change effect
(`Layout.tsx:186-205`, which runs `window.scrollTo(0, 0)` at `:198`
because the *destination* `/` parses to `lessonId === ""`, so the
"skip scroll-to-top for a lesson with a saved position" branch at
`:194-198` never applies when leaving a lesson), and the same auto-save
cleanup (`LessonPage.tsx:556-570`, which removes the listeners, cancels
the trailing timer and calls `flush()`). **Nothing in the navigation,
unmount, or Layout-effect code differs between the two links.** The
difference is entirely *where the link lives on the page*:

- The **breadcrumb is at the top of the article** (`<article
  class="reader">`, `LessonPage.tsx:564`), below the in-flow topbar. Once
  the learner has scrolled down to "Worked example" (scrollY ≈ 1200) or
  the "Assessment" area (scrollY ≈ 2100+), the breadcrumb is **far above
  the viewport — off-screen**. Reaching it requires scrolling the page
  back to the top (by wheel/trackpad, or by the browser agent's
  scroll-into-view before clicking, or by Tab-focus, which also scrolls
  the focused element into view).
- That upward scroll fires `window` `scroll` events → `onScroll`
  (`LessonPage.tsx:533-547`) → `saveThrottled({section:
  nearestSectionId(), y: window.scrollY})`. At scrollY ≈ 0–100 the first
  section (`learn`, ~500–700 px down the document) still has `top > 0`,
  so `nearestSectionId()` returns `"top"`. The value is written
  immediately if ≥1000 ms have passed since the last write, otherwise it
  sits in `latestRef` and is written by the trailing timer or by the
  unmount `flush()` (`LessonPage.tsx:522-532`) — either way it is
  persisted **before the click navigates**. The genuine stopped position
  is overwritten with `{section: "top", y: ≈0}`.
- The **sidebar link is in the fixed sidebar** (`.sidebar{position:fixed;
  …}`, `index.css`) — always visible at any scroll position. Clicking it
  requires **no scroll at all**, so no top-of-page scroll event ever
  fires, the last genuine position stays in `latestRef`/storage, and the
  restore works exactly. This is why the sidebar path is fine and the
  breadcrumb path is not.

So the primary root cause is: **the auto-save has no notion of
"navigation is starting — stop recording scrolls". Any scroll the user
(or their tooling) performs in order to *reach* a navigation link is
recorded as if it were reading, and for the breadcrumb that scroll is
always "back to the top", which is exactly the position that gets
destroyed.**

### 2.3 The second, latent race (must also be closed — but it is NOT the explanation for the breadcrumb/sidebar difference)

There is a real race in the code that produces the *same* destructive
write through a different path, and the fix must close it too:

1. The click commits: React unmounts `LessonReader` (lesson DOM removed)
   and mounts the Dashboard. The document shrinks, so the browser
   **clamps `scrollY`** (from ~2100 down toward the Dashboard's maxScroll)
   and fires a `scroll` event at the next rendering step.
2. `LessonReader`'s scroll listener is removed only in the **passive**
   (`useEffect`) cleanup (`LessonPage.tsx:556-570`), which runs in React's
   passive-effects flush — a separate task that can run *after* the
   rendering step that dispatches the clamp scroll event.
3. If the clamp scroll event fires first, `onScroll` runs while the
   lesson DOM is already gone: every `document.getElementById(id)` returns
   `null`, so `nearestSectionId()` returns `"top"`, and `y` is the clamped
   scroll position (≈0) → the same `{top, ≈0}` write.

Why this race does **not** explain the live evidence: it applies
**identically to both links** (same unmount, same document shrink, same
cleanup timing), yet the sidebar path was observed fine. The deterministic
breadcrumb-only mechanism (§2.2) fits the evidence; the race is a latent
hazard that happens to resolve in favour of the cleanup often enough to
leave the sidebar path intact. Note the related Layout-`scrollTo(0,0)`
race is **not** real: React runs child cleanups before parent effect
creates in the same passive flush, so the listener is already removed
before `Layout.tsx:198` executes — the clamp event (§2.3) is the only
live race, because it is triggered by the commit itself, not by the
Layout effect.

**Discriminating test for the next live check:** click the breadcrumb
*without any pre-click scroll* (e.g. keyboard Tab to it from the sidebar,
or a JS `element.click()` that does not scroll into view) and read
localStorage immediately. If the position still breaks, the clamp race
(§2.3) is operative; if it survives, §2.2 is confirmed as the sole live
mechanism. Either way the fix must guard both paths.

### 2.4 Interaction with the reset fix (e)

None — except that the same "scroll events after the user's intent has
moved on" hazard class is involved. The reset fix works by clearing the
refs *before* the state update and flagging its own scroll via
`restoringRef`; the breadcrumb defect is the mirror image (a scroll
*before* navigation being recorded as reading). Any fix for (2) must not
reintroduce a resurrection path for (e): the unmount `flush()` must still
save the last genuine position, and must still be a no-op after a reset
(`latestRef === null`).

---

## 3. (4) "Continue learning" opens Understanding numbers instead of Subtraction

### 3.1 The rule

`src/components/Dashboard.tsx:100-102`:

```ts
const nextLesson =
  LESSONS.find((lesson) => lesson.id === state.last && masteryCount(state, lesson.id) < 2) ??
  LESSONS.find((lesson) => masteryCount(state, lesson.id) < 2) ??
  LESSONS[0];
```

("Understanding numbers" is `id: "understanding-numbers"`,
`src/data/lessons-math.ts:16`; "Subtraction" is `id: "subtraction"`,
`lessons-math.ts:414`. "Understanding numbers" precedes "Subtraction" in
`LESSONS` order.)

### 3.2 Why Understanding numbers wins

The first `find` returns `state.last` whenever that lesson is **not
mastered** (`masteryCount < 2`, i.e. fewer than 2 of the 2 assessment
answers correct — `progress.tsx`, `masteryCount`). It never consults:

- `state.completed` — the **manual** "Mark as completed" mark
  (`toggleCompleted`, `progress.tsx`). A lesson the learner marked
  completed but did not master still satisfies `masteryCount < 2`, so it
  is chosen as "next".
- "first incomplete" — there is no such concept in the rule at all. Even
  the fallback (`LESSONS.find(masteryCount < 2)`) is "first **unmastered**",
  not "first incomplete": a manually-completed-but-unmastered lesson
  earlier in the list also wins the fallback.

So with `state.last === "understanding-numbers"`, that lesson manually
completed but unmastered, and "Subtraction" the first lesson that is
neither completed nor mastered, the first `find` hits immediately and
"Continue learning" (`Dashboard.tsx:208`, `lessonUrl(nextLesson.id)`)
opens Understanding numbers. The CTA label logic (`Dashboard.tsx:104-110`)
does not help: it says "Continue learning" whenever `state.last` is set,
regardless of whether `state.last` is completed.

### 3.3 Verdict: SEPARATE bug — do NOT fix in this round

- **Not the same root cause as (1).** (1) is a geometric threshold in
  `nearestSectionId()` (`LessonPage.tsx:114-122`) — a measurement of
  viewport geometry. (4) is a selection rule in `Dashboard.tsx:100-102`
  — a choice of which lesson id to link. Different file, different
  function, different inputs (scroll geometry vs. `state.last` /
  `masteryCount` / `completed`), different fix. Nothing in (1)'s fix
  touches it, and nothing in its fix touches (1).
- **Do not fix in this round.** The current rule may be the *intended*
  "resume where you left off" semantics — "Continue learning" arguably
  should resume the last lesson even if it was marked completed, since
  completion without mastery means the assessment is unfinished. Changing
  it to "first incomplete" is a product decision, not a bug fix, and the
  owner has not been asked. Per the brief: **investigated and reported
  only**.
- If the owner later confirms "first incomplete" is the intent, the fix
  is a one-line rule change in `Dashboard.tsx:100-102` (prefer the first
  lesson that is neither manually completed nor mastered, falling back to
  `state.last` when unmastered), plus a decision about what the CTA should
  say when the last lesson is completed but unmastered. That is a separate
  work item, not part of the (c)/(2) fix.

---

## 4. Why the round-1 jsdom tests missed (2) as well

The D1g case in `tools/test-defect1-section-label.mjs` and the R1/R3
cases in `tools/test-phase-b-regression.mjs` click the breadcrumb link
with `dashLink.click()` in jsdom — and pass. jsdom models **neither**
live mechanism:

- **No scroll-into-view:** jsdom's `click()` does not scroll the element
  into view (no layout), so the pre-click scroll to the top (§2.2) never
  happens.
- **No document-shrink clamp / rendering-step timing:** the test's
  `scrollTo` stub dispatches scroll events via `setTimeout(0)`, which
  runs after React's passive flush has removed the listener, so the clamp
  race (§2.3) never fires either.

The new regression tests must model both: (a) scroll the page to the top
*as part of reaching the breadcrumb* (or simulate the browser agent's
scroll-into-view) and assert the saved position is **unchanged**; (b)
dispatch a scroll event at `y = 0` after the lesson DOM is unmounted but
before the passive cleanup runs, and assert no `{top, 0}` write lands.

---

## 5. Recommended minimal fix direction (NOT implemented — for the implementer)

### Defect (c) — give the top-line rule a tolerance

- In `nearestSectionId()` (`LessonPage.tsx:114-122`), count a section
  once its container top is within a small tolerance **below** the
  viewport top, i.e. `top <= TOLERANCE`, with `TOLERANCE` in **[40, 77]
  px** (see §1.5 for the bounds; 40 px covers the scroll-margin landing,
  77 px covers a full wheel notch). Equivalently, measure the section
  *heading's* top with a tolerance of [63, 100] px. Do not use a
  viewport-fraction or the midpoint — the midpoint is the old defect.
- Alternatively, keep `<= 0` but measure the heading element instead of
  the section container *and* add the same tolerance — the tolerance is
  the essential part either way, because live tops are never exactly 0.
- Keep `SECTION_IDS` order, keep `"top"` for "no section started", keep
  the Dashboard rendering untouched (it already renders the stored value
  verbatim).

### Breadcrumb regression — stop recording scrolls once navigation has started

- The cleanest minimal change: in the breadcrumb `Link` (and ideally any
  lesson-internal navigation link), set a "leaving" flag / remove the
  scroll listener **synchronously on click** (before the navigation
  commit), and have `onScroll` bail when the flag is set; the unmount
  `flush()` still saves the last genuine position from `latestRef`.
  This closes §2.2 (the pre-click scroll is still recorded only if it
  happens *before* the click — which is genuine reading — and any scroll
  after the click is ignored).
- Close the clamp race (§2.3) at the same time, e.g. by removing the
  scroll listener in a `useLayoutEffect` cleanup (runs synchronously in
  the commit, before any rendering-step scroll event) or by having
  `onScroll` bail when `document.getElementById` finds no section
  elements (lesson DOM gone). Either is a few lines; do not restructure
  the save pipeline.
- Do **not** fix it by deleting the Layout `scrollTo(0, 0)` — that scroll
  is correct behaviour for a fresh page, and the race analysis (§2.3)
  shows it is not the culprit.

### (4) — no fix in this round (see §3.3).

---

## 6. Must NOT be changed

- **Reset fix (e)** — `LessonPage.tsx:852-881` (reset handler: clear
  `lastSavedRef`/`latestRef`, cancel trailing save, scroll to top before
  `update(resetLesson(...))`). Verified FIXED live in both rounds,
  including after completed+mastered. The (2) fix must not reintroduce
  any resurrection path: the unmount flush must remain a no-op when
  `latestRef` is null.
- **Exact-position restore** — `LessonPage.tsx:424-478` (retry-until-
  settled restore with `restoringRef` guard). Verified PASSING live via
  sidebar / reload / new tab. The (c) fix changes only *which section id*
  is recorded alongside `y`; the restore uses `y` only, so it is
  unaffected — but the tests must still assert restore within tolerance
  after the (c) change.
- **Storage key / schema** — `STORAGE_KEY = "py-math-academy.v1"`,
  `sanitizePositions`, `recordPosition`, `positionFor`, `resetLesson`
  (`src/lib/progress.tsx`) — untouched by round 1 and not implicated by
  any finding here.
- **Lesson content, section ids, `SECTION_IDS` order, Dashboard
  rendering, and the (4) rule** — out of scope for this round.

---

## 7. Open questions for the next live check (to confirm §2.2 vs §2.3)

1. Click the breadcrumb with **no pre-click scroll** (keyboard Tab or JS
   click) and read localStorage immediately after landing on the
   Dashboard: if the position survives, §2.2 is the sole live mechanism;
   if it breaks, the clamp race (§2.3) is also live.
2. After the (c) fix, scroll a heading to "the top" by wheel (not by
   `scrollIntoView`) and confirm the Dashboard names that section in 3/3
   trials — the fix must survive ordinary human scrolling, not just
   exact-boundary positioning.
3. Confirm the (4) product question with the owner before anyone touches
   `Dashboard.tsx:100-102`: should "Continue learning" resume the last
   lesson, or open the first incomplete lesson?

## Files read

- `src/components/LessonPage.tsx` (full; key: `nearestSectionId`
  `:114-122`, restore effect `:424-478`, auto-save effect `:486-575`,
  breadcrumb `:565-566`, reset handler `:852-881`)
- `src/components/Dashboard.tsx` (full; `nextLesson` `:100-102`,
  stopped line `:114-115`, Continue link `:208`)
- `src/components/Layout.tsx` (full; route-change effect `:186-205`,
  sidebar `NavLink` `:274-283`)
- `src/lib/progress.tsx` (full; `recordPosition`, `positionFor`,
  `resetLesson`, provider save-on-change `:455-460`)
- `src/styles/index.css` (minified; `.lesson-section` padding/margin/
  scroll-margin, `.panel` border, heading margins, no sticky header)
- `REVIEW-defects-fix.md` (round-1 reviewer report, incl. §9.1 D1d
  geometry note)
- `tools/test-defect1-section-label.mjs` (fake geometry: 300 px sections,
  600 px header offset, 1000 px viewport, exact-boundary scroll targets)
- `tools/test-phase-b-regression.mjs` (breadcrumb-leave cases R1/R3,
  jsdom `click()` only)
