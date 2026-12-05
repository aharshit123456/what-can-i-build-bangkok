# Onboarding and presentation: design

Date: 2026-12-05 · Status: approved in conversation (sections 1–4) · App: `app/` (live at https://aharshit123456.github.io/what-can-i-build-bangkok/)

## Goal

Ease a first-time visitor into the tool. A reviewer with a few minutes gets the story fast and then the controls; a Bangkok developer gets a short path to checking their own plot. Everything runs on the real engine and map: no video, no separate landing page, no new runtime dependencies.

Flow: **welcome card → 40-second tour played by the live engine → step-by-step spotlight guide that moves on when the user acts.** Each stage can be skipped. Every exit leaves the app in a normal, fully usable state.

## 1. The tour (storyboard)

It plays on the default plot (40 × 50 m, Soi Thong Lo 5, zone ย.10).

- **Caption bar:** a one-line caption, chapter dots and a progress bar, in a lower-third bar on the map.
- **Keys:** Space pauses or resumes, Esc skips, ← → jump between chapters.
- **Interruptions:** grabbing the map or pressing any control pauses the tour.

| # | Time | On the map | Caption (numbers read from the engine at run time) |
|---|---|---|---|
| 1 | 0–4 s | Fly from a high city view down to the plot | "Thong Lo, Bangkok. Zone ย.10: very-high-density residential." |
| 2 | 4–8 s | Plot outline draws itself; area counter ticks to the plot area | "A {w} × {d} m plot. What does the law let you build here?" (shown as "A {area} m² plot" if the plot isn't a rectangle) |
| 3 | 8–12 s | Frontage road pulses; label: road name, W, "estimated" | "The road it faces decides most of what follows." |
| 4 | 12–17 s | LOW envelope rises from the ground to its top (23 m) | "Under 23 m and 10,000 m² of floor, a building stays low-rise: lighter rules." |
| 5 | 17–21 s | Sky plane sweeps in from the far road edge | "Sky plane: no point higher than twice its distance from the far side of the road." |
| 6 | 21–26 s | Design A grows floor by floor; PASS chip pops in | "Design A: {n} storeys, FAR {far}. {verdict}. {binding note}." |
| 7 | 26–30 s | A tower outline flickers and turns red; B card flips to FAIL | "Design B, a tower: not allowed. A high-rise needs a road at least 10 m wide." (H1 reason from the verdict) |
| 8 | 30–37 s | W steps 6 → 8 → 10 → 12 m; HIGH envelope rises; tower grows, then turns red-hatched | "On a 12 m road the tower fits, but fails planting: its 6 m fire lane paves the open ground." (or the actual failing rule if it isn't Z4) |
| 9 | 37–40 s | Camera settles to the isometric view; W returns to the estimate | End card "Your turn": **Start with my own plot** (→ guide at step 2) · **Explore on my own** |

**Rules:**
- **Captions come from the engine.** Every figure is formatted from `SiteResult` / `DesignResult` / `Verdict` at that moment, never hard-coded. If the engine disagrees with the script's expectation (for example, B passes), the caption states what the engine says.
- **Reduced motion:** with `prefers-reduced-motion`, the same chapters play as cross-fades with no camera flights or growth.
- **Restore on exit:** at the end or on skip, the app returns to its pre-tour state (W override, selection, view, visibility, reveal = 1, camera = fit).

## 2. Welcome card and hand-off

- **First visit only** (`localStorage` key `gm.onboarding.v1`). The map loads behind and slowly orbits the default plot. The 3D context buildings are visible; envelopes and designs are hidden (reveal = 0), so the tour has something to show.
- **Card:**
  - Layout: a centred frosted panel that fades and rises in about 400 ms; a bottom sheet on a phone.
  - Title: **"What can I build here?"**
  - Sub-line: "Draw a plot in Bangkok and see what the law lets you build, in 3D."
  - Zone line: "Zone ย.10 · Bangkok Comprehensive Plan 2556".
  - Buttons: **▶ Watch the 40-second tour** (primary) · **Start with my own plot** · **Explore on my own** (text link).
  - Footnote: "Concept-stage check, not a permit review."
- **Where each choice leads:**
  - Tour → the card shrinks into the caption bar and the tour plays.
  - Start with my own plot → the guide starts at step 2.
  - Explore → the card fades out. A "New here? Guide · Tour" chip sits in the panel header for 30 s, then shrinks to a "?" button.
- **Coming back:**
  - No welcome card.
  - The **"?"** button in the panel header offers *Replay tour* and *Show guide*.
- **URL rules:**
  - A share link (`?plot=` present) never shows the welcome card.
  - `?tour=1` forces the tour to start, for reviewers and tests.
  - `?onboarding=0` suppresses all onboarding, for the screenshot and break-it scripts.

## 3. The guide (spotlight)

**How it looks:** a soft dim over the page, with a rounded cut-out around the target that animates between steps. A tip card sits beside the cut-out: step title, one or two sentences, "Step n of 6", and **Next** · **Back** · **Skip guide**.

**How it behaves:**
- The rest of the page stays clickable.
- Each step also moves on by itself when the user performs its action: a tick animation, then the cut-out glides on.
- The panel scrolls the target into view before the cut-out moves there.
- On a phone, the tip card docks at the bottom of the screen.

| # | Target (`data-guide`) | Tip | Moves on when |
|---|---|---|---|
| 1 | `type`: building-type select | "Pick what you want to build. Open space, parking, the EIA trigger and size limits change with it." | `options.use` changes |
| 2 | `plot`: Plot section (import box opened) | "Use your real plot: draw it on the map, paste corner coordinates (lat/lng or UTM from a survey), or drop a GeoJSON or KML file." | a new plot is placed (load token / plot change) |
| 3 | `road`: W slider and road select | "Most rules hang on the road the plot faces. Its width is estimated from map data, so set the real one. Try 12 m." | W changes |
| 4 | `designs`: design strip and cards (B selected) | "Each design has a checklist. Red rows are the reasons it fails; *binding* marks the rule that stopped it growing. The Z4 box shows the planting shortfall." | a card is opened or selected |
| 5 | `assumptions`: Assumptions section | "Where the law is ambiguous, the tool shows its reading. Flip one and watch the results change. Then try to break it." | any assumption option changes |
| 6 | `share`: share and export row | "Copy a link to this exact plot and settings, or download the 3D model (GLB) and the full checklist (CSV)." | Done |

**Rules:**
- **Missing target:** if a target is missing or hidden, point at the nearest ancestor that exists; if none exists, centre the tip card with no cut-out.
- **Hands off:** the guide never changes the plot or settings. The only things it does for the user are opening the import `<details>` (step 2) and selecting design B (step 4).
- **Exit:** Esc or Skip ends it at once.
- **Finish:** a "You're set" toast (about 3 s) with a "Replay tour" link.

## 4. How it's built

**New folder `app/src/onboarding/`:**

| File | What it does |
|---|---|
| `store.ts` | Phase state (`welcome` / `tour` / `guide` / `idle`) and the guide step index. Reads and writes `localStorage` and applies the URL rules. Pure functions plus a small React hook. |
| `director.ts` | Timeline runner. A chapter is `async (ctx) => void`. `ctx` provides `tween(ms, f, ease)` on animation frames (pause-aware), `wait(ms)`, `waitFor(promise)` and `signal` (an `AbortSignal`). It supports `play`, `pause`, `resume`, `skip` (abort the current chapter, then run its `finish` to the end state) and `seek(i)`. |
| `tourScript.ts` | The 9 chapters. It acts only through the `Controls` interface and reads engine results through `ctx.read()`. |
| `controls.ts` | The typed `Controls` interface (see below). `App.tsx` builds it. In dev it is also exposed as `window.__gm`, replacing the current untyped hook. |
| `WelcomeCard.tsx`, `CaptionBar.tsx`, `Spotlight.tsx`, `HelpMenu.tsx` | The interface pieces. `Spotlight` is an SVG mask overlay plus a tip card. It tracks its target with `getBoundingClientRect` and repositions on `ResizeObserver` and panel scroll. |
| `guideSteps.ts` | Step definitions: target, text, an `advance(prev, next)` check on app state, and an optional `onEnter` (open the import box, select B). |
| `onboarding.css` | Card, caption bar, spotlight and toast styles. Transitions only. Honours `prefers-reduced-motion`. |

**`Controls`:**
- `setW(w | null)`, `select(id | null)`, `setView(mode)`, `setVisibility(partial)`, `setReveal(partial)`, `setOrbit(bool)`
- `camera.flyTo(opts)` and `camera.preset(p)`; both resolve on `moveend`
- `pulseFrontage(on)`, `drawPlotOutline(t: 0..1)`
- `snapshot()` / `restore(snap)`
- `read()`: returns `{ site, A, B }`

**Changes to existing code:**
- **`map/ThreeLayer.ts`:** `setReveal({ low, high, sky, designA, designB }: 0..1)` with `renderer.localClippingEnabled = true`.
  - Each group has a horizontal clipping plane at `z = reveal × groupTop`.
  - The sky plane uses a vertical plane that moves along the road-normal `u` from the far road edge.
  - Reveal changes only the plane constants and triggers a repaint, never an engine rebuild.
  - The default is 1 everywhere, so the normal view is unchanged.
- **`map/MapView.tsx`:**
  - `drawPlotOutline(t)` writes a partial outline (cumulative length up to `t`) to the `plot` source; `t = 1` restores the normal data.
  - `pulseFrontage(on)` animates the `frontage-line` paint `line-width` and `line-opacity` in a loop until it is turned off.
  - Camera moves return promises resolving on `moveend`, and are cancellable.
  - The welcome orbit reuses the existing orbit effect.
- **`App.tsx`:** builds `Controls`, holds the onboarding phase, mounts the onboarding components, and adds `data-guide` attributes through `Panel` (no layout change).
- **`ui/Panel.tsx`:** `data-guide` attributes on the targets; a "?" button in the header that opens `HelpMenu`.
- **W glide:** in chapter 8, W steps 6 → 8 → 10 → 12 (4 engine rebuilds). Smoothness comes from the reveal tweens.

## Error handling

- **Chapter error:** any exception in a chapter ends the tour and calls `restore(snapshot)`. It is logged once to the console, with no user-facing error beyond a toast: "Tour stopped — the tool is ready to use."
- **Data not ready:** the tour waits for the data and the first engine result before chapter 1, with a 10 s timeout. On timeout it falls back to the guide.
- **Storage blocked:** onboarding still works and simply shows the welcome card each time.

## Testing

**Unit (Vitest):**
- director: play, pause, resume order; skip runs `finish`; abort cancels pending tweens and waits; seek (fake timers);
- store: first visit, return visit, share link, `?tour=1`, `?onboarding=0`;
- each guide step's `advance` check.

**Browser** (`scripts/breakit.mjs`):
- the existing scenarios get `onboarding=0`;
- new scenarios:
  - a first visit shows the card; a share link doesn't;
  - `?tour=1` runs to the end with no console errors, and the final state equals the default (W estimate, nothing selected, reveal 1, no overlay);
  - Esc in each chapter restores the default;
  - each guide step's target exists and is visible;
  - the phone viewport;
  - reduced motion (`Emulation.setEmulatedMedia`);
  - a screenshot per chapter into `screenshots/onboarding/`.

## Out of scope

- Narration and audio; localisation (Thai UI).
- Analytics.
- A tour for other zones or building types (the guide covers building type; the tour uses the condo default).
