# Undo/redo, a bin for deleted designs, and the rotate tool: design

Date: 2026-12-05. Deadline for the assignment: 2026-12-06 23:55 UTC.
Builds on `2026-12-05-design-library-editor-import-agent-design.md`. This spec replaces that spec's §5 "Undo/redo" line.

## Goal

Work in the tool should never be lost by accident, and the editor should be able to turn a building, not only move its corners:

1. **Undo/redo for the plot and settings** in the main view (dragging corners, reset, draw new, import, road width, frontage, building type, design parameters). Inside the editor, Cmd+Z keeps undoing design edits, as it does now.
2. **A bin for deleted designs:** deleting a design from *My designs* is no longer permanent. A toast offers Undo, and the bin can restore it.
3. **A rotate tool (R key)** in the editor, for one band (a component: podium, tower, shops) or the whole building.
4. **Four gap fixes** from the use-case review (`research/06-use-cases-and-edge-cases.md` Part 3), in §10:
   - a warning when a share link points at a design saved only in this browser;
   - showing designs saved for an earlier shape of the plot;
   - a clearer prompt when tower feasibility rests on an estimated road width;
   - a plain message when the browser has no WebGL;
   - for a plot outside ย.10 (or outside the mapped area): the zone named in plain words, a button that moves the plot to the nearest ย.10 spot, and a map layer showing where ย.10 is (§10.5).

## Decisions (from the user)

| Question | Decision |
|---|---|
| Where Cmd+Z works | The editor (design edits) while it is open; the main view (plot and settings) otherwise. Deleting a design is undone through the toast and the bin, not Cmd+Z |
| Rotate | An R-key tool for buildings and their components (bands), not only corner dragging |
| Scope | These three items only. Design versions, editor drafts, version compare, two-tab sync and "align to frontage" were considered and left out (see Non-goals) |

## Non-goals

- **Design versions** (every Save kept as v1, v2, v3 with compare and restore). Saving a design replaces it, as today.
- **Editor drafts** that survive a reload. The browser's leave-page warning stays the safeguard.
- Keeping the undo history across a reload. The URL already restores the current plot and settings.
- Undo for view state: camera, layers, selection, gallery, guide, plan view, orbit.
- Undo of renaming a design.
- Rotating the plot. The plot is the land; only designs rotate.
- "Align to frontage" and any scale tool.

## Before you start

- The guided editor (`app/src/editor/`, plus its wiring in `App.tsx`, `MapView.tsx` and `Panel.tsx`) is being written by another session and is uncommitted at the time of writing. **Start after that work is committed**, then build on it. Don't rewrite its band operations or fixes.
- Don't push to `main` (it deploys). Run tests only when the user allows it.

## 1. A generic history module: `app/src/history/history.ts`

Move the editor's `History` out of `editorState.ts` and make it generic, so the editor and the main view share one tested implementation.

```ts
export interface Step<T> { state: T; label: string; key?: string; at: number }
export interface History<T> { past: Step<T>[]; present: Step<T>; future: Step<T>[]; cap: number }

startHistory<T>(state: T, cap: number): History<T>
push<T>(h, state: T, label: string, opts?: { coalesceKey?: string; windowMs?: number; now?: number }): History<T>
replace<T>(h, state: T): History<T>          // change the present without a new step (during a drag)
undo<T>(h): History<T>
redo<T>(h): History<T>
canUndo / canRedo / undoLabel / redoLabel
```

- A `push` of the same object as the present state does nothing.
- **Coalescing:** a `push` with the same `coalesceKey` as the present step, within `windowMs` (default 1000 ms) of it, replaces the present instead of adding a step. This is for typing in number fields and spinner clicks, so 6 → 7 → 8 → 12 becomes one step, "Road width 6 → 12 m". The label keeps the starting value.
- Labels show in the button tooltips: "Undo: move corner", "Redo: building type: hotel".
- The editor uses `History<EditDesign>` with cap 50, as now.
  - Its operations get labels: "Clip Tower to the envelope", "Add band above Podium", "Delete band Tower", "Edit outline of Tower", "Rotate Tower 30°".
  - Its existing tests keep their meaning.

## 2. Undo/redo for the plot and settings: `app/src/history/useWorkHistory.ts`

### 2.1 What a step holds

```ts
interface WorkState {
  plot: LngLat[];
  edgeOverride: number | null;
  wOverride: number | null;
  options: EngineOptions;   // building type and engine options
  dp: DesignParams;          // unit size, floor heights, etc.
}
```

- These five values become one state held by `useWorkHistory` (cap 100). `App` reads them from `history.present.state` instead of from five separate `useState`s.
- The setters become actions, each pushing a labelled step:

| Action | Label | Step rule |
|---|---|---|
| Drag a corner or an edge midpoint | "Move corner", "Add corner" | one step per gesture (see 2.2) |
| Delete a corner (terra-draw right-click) | "Delete corner" | one step |
| Draw new plot (on finish) | "Draw new plot" | one step |
| Reset to default plot | "Reset plot" | one step |
| Import a plot (coordinates, GeoJSON, KML) | "Import plot" | one step |
| Road width typed, or reset to the estimate | "Road width 6 → 12 m" / "Road width: estimate" | coalesce key `w` |
| Frontage edge chosen | "Frontage: edge 3" | one step |
| Building type | "Building type: hotel" | one step |
| A design parameter | "Unit size 60 → 45 m²" | coalesce key `dp.<field>` |

**Rules that follow from an edit are part of the action, not effects**, so undo restores exactly what was recorded:

- `onPlotChange` already clears `edgeOverride` when the vertex count changes. Keep that, inside the plot action's new state.
- **The effect that resets a typed road width when the governing road changes** (the `lastRoad` ref in `App.tsx`) must not run after an undo or redo. If it did, it would wipe out the width the undo just restored.
  - Move it into the plot and frontage actions: work out the governing road for the new state, and clear `wOverride` in that same step if the road changed.
  - Delete the effect.
  - Test it (§8).

### 2.2 One drag = one step

`MapView` emits `onPlotChange` once per animation frame while a corner is being dragged.

- The first change after the plot was idle opens a step (`push`). Further changes in the same gesture use `replace`.
- The gesture ends on terra-draw's select-mode `finish` event, or after 400 ms without changes as a fallback. The next change then opens a new step.
- A rejected ring (self-intersecting, too many vertices) never enters the history. The existing "keeping the last valid plot" message stays.

### 2.3 Undo puts the plot back on the map

Undo and redo change `plot` in the history; the map must then show it. Use the existing `load = { ring, token }` mechanism to push the ring into terra-draw, with a flag so this reload:

- **doesn't move the camera** (no fit-to-plot on undo), and
- **doesn't send `onPlotChange` back into the history.** Guard it with a "restoring" ref that `onPlotChange` checks.

### 2.4 Controls

- **Buttons:** ↶ and ↷ in the panel header, disabled when there is nothing to undo or redo.
  - Tooltip and `aria-label`: "Undo: move corner (⌘Z)", with Ctrl on Windows and Linux.
  - While the editor is open, the same buttons act on the editor's history. The editor's own ↶ ↷ buttons can stay or be removed; there must not be two sets visible at once.
- **Keyboard:** one global handler in `App` replaces the listener in `useEditor.ts`.
  - Cmd/Ctrl+Z undoes; Shift+Cmd/Ctrl+Z and Ctrl+Y redo.
  - It undoes in the editor's history while the editor is open, and in the work history otherwise.
  - It does nothing while focus is in an `input`, `textarea`, `select` or contenteditable element; those keep their own text undo.
  - It does nothing while a new plot is being drawn (terra-draw polygon mode).
  - The rule lives in a pure function `routeKey(e, { editorOpen, drawing, rotating })`, which returns `'undo' | 'redo' | 'rotate' | 'selectAll' | null`, so it can be tested. It also routes the R and A keys (§4).
- **Feedback:** after an undo, the existing message area under the header says what was undone, e.g. "Undid: reset plot". No modal.
- The share URL keeps following the present state, so undo updates it like any edit.

## 3. A bin for deleted designs

### 3.1 Storage

Add one optional field to `MyDesign` in `design/mine.ts`:

```ts
deletedAt?: string;   // ISO time; set = in the bin
```

- The storage key stays `bkk-designs-v1`. The format is unchanged otherwise, so there is no migration, and old saved data loads as it is.
- New pure functions, all tested:
  - `trashDesign(all, id, now)` and `untrashDesign(all, id)`;
  - `deleteForever(all, id)` and `emptyBin(all)`;
  - `purgeBin(all, now)`, which removes designs that have been in the bin for more than 30 days and runs on load.
- Designs in the bin are left out of the library, the gallery, the ranking, compare and share links. A link to one (`sel=my-3`) gives the existing "design not found" message.

### 3.2 UI

- **Delete** on a design calls `trashDesign`. The selection and compare are cleared if they pointed at it.
  - A toast appears: "Moved ‘Courtyard’ to the bin. Undo". It lasts 8 s, and Undo calls `untrashDesign`.
- At the bottom of *My designs*, a "Bin (2)" disclosure:
  - each row shows the name and when it was deleted, with **Restore** and **Delete forever**;
  - **Empty bin** sits at the end of the list;
  - **Delete forever** and **Empty bin** ask in place ("Delete forever? This can't be undone. [Delete] [Cancel]"), not with `window.confirm`;
  - the bin shows only designs for the current plot, like *My designs*.

### 3.3 The toast: `ui/Toast.tsx`

- One message at a time, with an optional action button and auto-dismiss.
- It sits in an `aria-live="polite"` region.
- Keyboard: Esc dismisses it; the action button is focusable.
- The editor's "Applied: … Undo" line can use it if that is a small change; otherwise leave the editor's line alone.

## 4. Rotate tool (R)

### 4.1 What it rotates

In the editor, the **selection** is one band or **the whole building**:

- Clicking a band card, or its outline on the map, selects that band, as today.
- A new **"Whole building"** button above the band list (key **A**) selects all bands.
- **R** starts rotating the selection about a pivot:
  - one band turns about the centroid of its outline;
  - the whole building turns about the centroid of its largest ground-level band, with all bands turning together about that one point so they stay stacked.
- With no band selected, R rotates the whole building, and the hint says so.
- Outlines and holes rotate; z0, floors, floor heights and uses don't change.
- Outside the editor R does nothing. Starters and saved designs are changed only through the editor, so every rotation can be undone and saved.

### 4.2 How it works for the user

**Keyboard**

| Input | Effect |
|---|---|
| **R** | Enter rotate mode |
| Move the mouse | Rotate live around the pivot. The angle is the mouse's bearing from the pivot on the ground, relative to where it was when R was pressed |
| **Shift** | Snap to 15° steps |
| A number, e.g. `R 30 Enter` | Set the angle exactly (a minus sign is allowed) |
| **Enter** or a click | Confirm |
| **Esc** or a right-click | Cancel and put the outline back |

- R works only with no modifier key. Cmd+R and Ctrl+R must still reload the page.
- R does nothing while focus is in an input or while a corner is being dragged.

**On the map, while rotating**

- A thin line from the pivot to the cursor, an arc from the starting bearing, and the angle as a label ("+30°").
- The selected outline, in the selection colour, as it turns.
- Map panning and map rotation (MapLibre `dragPan`, `dragRotate`) are paused, and turned back on when the rotation is confirmed or cancelled.

**In the panel, for the selection, an Angle row**

- A number field, "Rotate by [ 0 ]°", with Apply, for people who don't use the keyboard.
- **↺ 90°** and **↻ 90°** buttons.
- A hint: "Press R to rotate on the map; Shift for 15° steps."

**Live check:** the checklist updates while rotating, at most every 100 ms, and fully on confirm. A rotation that pushes a band outside the envelope shows the failing rows as usual, and "Clip band X to the envelope" is the fix.

### 4.3 Under the hood

**Pure functions** in `editor/transform.ts`, working in local metres:

```ts
rotateRing(r: Vec2[], deg: number, pivot: Vec2): Vec2[]
rotateBand(b: EditBand, deg: number, pivot: Vec2): EditBand          // outline + holes
rotateBands(d: EditDesign, sel: number | 'all', deg: number): EditDesign
pivotOf(d: EditDesign, sel: number | 'all'): Vec2
snapAngle(deg: number, step = 15): number
```

Degrees are counter-clockwise-positive in local metres; on screen, a positive angle is shown turning anticlockwise.

**Pointer:** turn the screen position into a ground position (`map.unproject` → lng/lat → `LocalFrame.toLocal`), then take `atan2` about the pivot. This is correct at any map pitch and bearing.

**Drawing:**

- The overlay (line, arc, label) is a GeoJSON source with a line layer on the map, updated each animation frame.
- The rotated outline goes through the same path that shows the selected band's outline today: the band's terra-draw feature, replaced without emitting `onBandChange`.

**State:** a small reducer in `editor/useRotate.ts`:

```
idle → R → rotating(start bearing, typed text)
rotating → mouse move / Shift / digits → rotating
rotating → Enter / click → confirmed
rotating → Esc / right-click → idle
```

**Turn off terra-draw's built-in rotate and scale:** set `keyEvents: { rotate: null, scale: null }` in its select mode. Its default rotate key, Ctrl+R, would also reload the page.

**Undo:**

- One rotation is one editor history step: `push` on confirm, `replace` during the gesture.
- Labels: "Rotate Tower 30°", "Rotate building −90°".
- Cancelling restores the state from before R and adds no step.

**Validity:** rotation about a fixed point keeps the area and can't make an outline cross itself. Run `validOutline` on confirm anyway, to catch floating-point noise.

## 5. Errors and edge cases

| Case | Behaviour |
|---|---|
| Browser storage blocked (private mode) | The bin works in memory for the session, like *My designs* today |
| Undo pressed while a corner is being dragged | Ignored until the drag ends |
| Undo back to a plot with different designs | *My designs* follows the plot hash, as today. Designs of other plots are kept, just not shown |
| A deleted design is selected or in compare | Cleared on delete, and restored only by the user |
| R pressed while drawing or dragging | Ignored |
| Rotating a band in an auto-stacked tower | Only its outline turns; the stacking is unchanged |
| The map is rotated or tilted | Angles are measured on the ground in local metres, so they stay correct |
| Undo while rotating | Ignored; Esc first |

## 6. Files

| File | Change |
|---|---|
| `app/src/history/history.ts` (new) | Generic history (§1) |
| `app/src/history/useWorkHistory.ts` (new) | `WorkState`, actions, one step per drag (§2) |
| `app/src/history/routeKey.ts` (new) | Keyboard routing for Z, Y, R and A (§2.4, §4) |
| `app/src/editor/editorState.ts`, `useEditor.ts` | Use `history.ts`; step labels; remove the keydown listener (it moves to `App`) |
| `app/src/editor/transform.ts` (new) | Rotate, pivot, snap (§4.3) |
| `app/src/editor/useRotate.ts` (new) | Rotate-mode reducer and pointer handling |
| `app/src/editor/Editor.tsx`, `BandList.tsx` | "Whole building" selection; Angle row |
| `app/src/design/mine.ts` | `deletedAt`; bin functions (§3.1) |
| `app/src/App.tsx` | Work state from the history; actions; road-width reset moved into actions; global key handler; trash and toast |
| `app/src/map/MapView.tsx` | End-of-drag signal; reload without camera fit or re-emit; rotate overlay layer; map drag paused while rotating; terra-draw rotate and scale keys off |
| *My designs* list (wherever it lives today, e.g. `ui/Panel.tsx`) | Delete to bin; bin disclosure |
| `app/src/ui/Toast.tsx` (new) | Toast |
| `app/src/data/zoneLabel.ts`, `app/src/data/placeInZone.ts` (new) | Zone names from the data's category; move the plot into ย.10 (§10.5) |

## 7. Priorities and cut lines

Time at writing: 2026-12-05 about 12:00 UTC. All items are P0. (By 12:30 UTC items 1 and 2 were already built, ahead of these dates.) Work in this order, and commit after each:

| # | Scope | Estimate | Done by (UTC) |
|---|---|---|---|
| 1 | §1 generic history; §2 undo/redo for the plot and settings, with buttons and keyboard routing | 3–4 h | 2026-12-06 06:00 |
| 2 | §3 bin, toast with Undo | ~1 h | 2026-12-06 07:30 |
| 3 | §4 rotate: selection, ±90° buttons, typed angle, then R with mouse and Shift snap | 2–3 h | 2026-12-06 11:00 |
| 4 | §10.1 local-design link warning; §10.3 road-width prompt | ~45 min | straight after item 3 |
| 5 | §10.5 outside ย.10: zone named, "Move to a ย.10 plot nearby", ย.10 areas layer | ~1 h | after item 4 |
| 6 | §10.4 no-WebGL message; §10.2 designs for an earlier plot shape | ~1.5 h | after item 5; everything by 2026-12-06 12:00 |
| 7 *(optional)* | §10.6 reality check against real towers: notes only, no app change | 1.5–2 h (or ~45 min for two towers) | only if time is left before 2026-12-06 12:00; never ahead of items 1–6 |

- **Cut line:** if item 3 runs late, ship the ±90° buttons and the typed angle (both through the same `rotateBands`), and drop the R-and-mouse mode.
- The gap fixes are small and independent. If time is short, do them in the order 10.1, 10.3, 10.5, 10.4, 10.2; each is worth more to a reviewer than the R-and-mouse part of rotate.
- **Stop all feature work by 2026-12-06 12:00 UTC.** The rest of the day is for tests, the deploy and the write-up.

## 8. Tests (write them; run only when the user allows)

**`history/history.test.ts`**

- push, undo and redo;
- a new push clears the redo list;
- the cap;
- `replace`;
- coalescing, inside and outside the time window;
- pushing the same object does nothing;
- the labels.

**`history/useWorkHistory.test.ts`** (the pure parts)

- a drag of 30 frames is one step;
- deleting a corner is one step;
- a rejected ring adds nothing;
- **undoing a plot change restores `wOverride`, and the road-width reset does not fire;**
- a change in vertex count clears `edgeOverride` in the same step.

**`history/routeKey.test.ts`**

- editor open vs closed;
- focus in an input;
- drawing mode;
- Shift+Z and Ctrl+Y;
- R with and without Cmd or Ctrl;
- R while rotating.

**`design/mine.test.ts`**

- trash, untrash, delete forever and empty bin;
- the purge after 30 days;
- trashed designs are left out of the plot's list;
- old data without `deletedAt` loads unchanged.

**`editor/transform.test.ts`**

- rotating by 360°, or by 90° four times, gives back the outline;
- the area is unchanged;
- holes turn with the outline;
- a whole-building rotation keeps every band's offset from the pivot;
- `snapAngle`.

**`editor/useRotate.test.ts`** (the reducer)

- R, then typing "-30", then Enter gives −30°;
- Esc puts the outline back and adds no history step.

**The existing editor tests** keep passing after the move to `history.ts`.

**Gap fixes (§10)**

- `share.test.ts`: `isLocalOnly(sel)` is true for `my-3` and false for preset ids.
- `design/mine.test.ts`: `nearbyDesigns` finds a design whose plot centroid is 25 m away and leaves out one 200 m away; skips the bin and the current plot; `refileDesign` changes only `plot`.
- `ui/roadPrompt.test.ts`: the prompt appears for an estimated W with an H1 road failure; it doesn't for a user-typed W; the "passes only if" variant appears for an estimated W ≥ 10 m when the tower passes.
- `map/webgl.test.ts`: `hasWebGL` with a stub canvas that returns null → false.
- `scripts/breakit.mjs`:
  - select a saved design, press Copy link: the warning shows;
  - save a design, move a corner 30 m: the "earlier shape" line shows, and Move to this plot works;
  - launch Chrome with `--disable-webgl`: the message shows and the panel still works;
  - draw a plot in ย.9: the panel names "ย.9 · high-density residential"; *Move to a ย.10 plot nearby* moves it, and the result is assessed with no boundary crossing; Cmd+Z puts it back in ย.9.
- `data/placeInZone.test.ts`:
  - the default plot shifted into ย.9 is moved back into ย.10 with no crossing;
  - the shape is kept (same area and edge lengths);
  - the nearest spot wins;
  - a plot too big to fit returns null;
  - a plot in ย.10 but outside the data area is moved inside it.
- `data/zoneLabel.test.ts`: every zone code in the zoning file gets a label; an unknown code falls back to the code itself.

**New `scripts/breakit.mjs` scenarios**

- drag a corner, undo, redo: check the plot and its area;
- reset the plot, then undo;
- delete a design, then Undo from the toast; delete again, then Restore from the bin;
- in the editor, select the tower, press R, type 90, press Enter: the outline has turned and the checklist re-ran; Cmd+Z puts it back.

## 10. Gap fixes from the use-case review

Source: `research/06-use-cases-and-edge-cases.md`, Part 3, gaps 1–4.

### 10.1 A share link to a design saved only in this browser

*My designs* live in the sender's `localStorage`. A link with `sel=my-3` opens "not found" for anyone else, and the sender isn't told.

- **When:** *Copy link* is pressed while the selection or the compare pick is one of *My designs* (`my-<n>`).
- **What:**
  - Copy the link as usual.
  - Show the toast (§3.3): "Link copied. ‘Courtyard’ is saved only in this browser: the link opens the plot and settings, not this design. To share the design, send its file. [Download design]". The action downloads the `.bkk-design.json` through the existing `downloadDesign`.
  - The toast stays 12 s, longer than the usual 8 s.
- **Copy link tooltip:** gains "Your own designs aren't in the link: download them to share."
- **Recipient side:** when a link's `sel` is `my-<n>` and it isn't in this browser, replace the generic "not found" with: "This link points at a design saved in someone else's browser. Ask them for the design file and import it (Import → Design)."
- Pure helper in `share.ts`: `isLocalOnly(sel: string): boolean`.
- **Out of scope:** putting the design itself into the link (compressed bands in the URL). That's a later improvement.

### 10.2 Designs saved for an earlier shape of the plot

*My designs* are filed by `plotHashOf(plot)` (centroid to about 10 m and area to about 20 m²). After a small plot edit, designs saved for the old shape drop out of the list. They are still stored, and undo brings them back, but nothing says so.

- **Pure function** in `design/mine.ts`, with the hash parsed back into its centroid and area:
  ```ts
  nearbyDesigns(all: MyDesign[], plotHash: string, maxDistM = 50): MyDesign[]
  ```
  It returns designs that aren't in the bin, are not filed under `plotHash`, and whose plot centroid is within `maxDistM` of the current one.
- **UI:** at the end of *My designs*, when the list is non-empty, show "2 designs are saved for an earlier shape of this plot. [Show]". Show expands a list, and each row has:
  - **Check on this plot:** files the design under the current plot (`refileDesign(all, id, plotHash)`, which changes only `plot`), with the toast "Moved ‘X’ to this plot. Undo". Its bands are in lng/lat, so they check correctly on the new shape. Anything outside the plot fails G1, and the editor's "Clip" fix applies.
  - **Open its plot:** loads the design's own plot from its file (`file.plot`), as one work-history step, "Load plot of ‘X’", so Cmd+Z returns. If the file has no plot, this button is hidden.
- The bin (§3) keeps showing only the current plot's designs.

### 10.3 Tower feasibility on an estimated road width

H1 (a high-rise needs a road of at least 10 m) often decides whether a tower is possible, and an untagged soi is estimated (for example 6 m from its class). The panel says "estimated", but the high-rise card doesn't link the two.

- **When** the road width is not typed by the user (`wIsUser` false):
  - and the high-rise card fails H1 on road width, the card adds a line: "The road width is estimated (6 m, from the road class). A tower needs at least 10 m. Measure the right-of-way, then [Enter the road width]";
  - and W ≥ 10 m and the best tower passes, the card adds: "This tower passes only if the estimated 12 m road width is right. [Enter the road width]".
- The button scrolls to the road-width field and focuses it. It's a normal input, so a typed value is one undo step ("Road width 6 → 12 m").
- No new rule logic: the condition uses the existing H1 row (its failing reason is the road width) and `wIsUser`. Put it in a pure helper, `roadPrompt(view, W, wIsUser, estimateDetail)`, so it can be tested.

### 10.4 No WebGL, or a lost WebGL context

Without WebGL the map is blank, with no message. If the graphics context is lost (driver reset, GPU memory pressure), the 3D view stops silently.

- **On start:** in `MapView`, before creating the map, test `canvas.getContext('webgl2') || canvas.getContext('webgl')` with a throwaway canvas.
  - If neither works, don't create the map. Show a message in the map area: "This browser can't show the 3D map (WebGL is turned off or not supported). The rules, numbers and checklists on the right still work. Try another browser, or turn on hardware acceleration."
  - The panel works as usual: the site is computed from the plot without the map, and the default plot or a plot from a link still loads.
- **During use:** listen for `webglcontextlost` on the map canvas. Show over the map: "The 3D view stopped (the graphics card reset it). [Reload the view]". The button calls `location.reload()`; the URL holds the state, so nothing is lost except the undo history.
- Pure helper `hasWebGL(doc = document): boolean` in `map/webgl.ts`.

### 10.5 Plots outside ย.10, or outside the mapped area

A reviewer will draw a plot somewhere else. Today they get "NOT ASSESSED … for illustration only", and the header says "Zone ย.9: not covered". That's correct, but it's a dead end and can read as "the tool doesn't work".

Facts this rests on (checked on 2026-12-05 against `public/data`):
- The zoning file covers the whole 2013 plan: 25 zone codes, each with a `category` (`residential_low`, `residential_medium`, `residential_high`, `commercial`, `industrial`, `warehouse`, `agriculture`, `conservation`).
- The building and road extract (`osm-meta.json` bbox: 13.717–13.7315 N, 100.571–100.587 E, around Thong Lo and Ekkamai) overlaps only ย.10 (4 polygons) and ย.9 (3 polygons).

**1. Name the zone in plain words.**
- Add a pure helper, `zoneLabel(code, category)`, in `data/zoneLabel.ts`. It returns, for example, "ย.9 · high-density residential" or "พ.3 · commercial". The words come from the `category` property only, not from a hand-written list of zone meanings, so nothing is claimed that hasn't been checked.
- Use it in the jurisdiction badge, the zone section of the panel and the verdict headline: "NOT ASSESSED: this plot is in ย.9 (high-density residential). The rules are encoded for ย.10 only; the figures below use ย.10 rules for illustration."

**2. "Move to a ย.10 plot nearby."**
- When the zone isn't ย.10, or the plot crosses into another zone, show a button under the headline: **Move to a ย.10 plot nearby**.
- When the plot is in ย.10 but outside the building and road data, show **Move into the mapped area** instead, with the line "3D buildings and roads are mapped around Thong Lo and Ekkamai only."
- Pure function in `data/placeInZone.ts`:
  ```ts
  placeInZone(plot: LngLat[], zoning: ZoneFeature[], zone: string, bbox): LngLat[] | null
  ```
  It moves the plot without changing its shape or turning it:
  - it tries target points on a 20 m grid inside `bbox`, nearest to the current centroid first;
  - for each, it moves the plot's centroid there and runs `checkZone`;
  - it returns the first position where the zone is `zone` and nothing crosses a boundary;
  - it returns null if nothing fits.

  Use the zone index from 3a8183e so the search stays fast (well under 100 ms).
- **Apply:**
  - it is one work-history step, "Move plot into ย.10", so Cmd+Z returns it;
  - the camera flies to the new plot;
  - the frontage and road width are estimated again, as after an import, with the same "check them" note.
- **If it returns null** (the plot is larger than any ย.10 area in the data), say: "This plot is too large to fit inside a ย.10 area here. [Use the default plot]".

**3. "Show ย.10 areas" layer.**
- A checkbox in the View section adds two map layers from the zoning data, filtered to `zone == 'ย.10'`:
  - a faint fill (opacity about 0.08);
  - a dashed outline in the accent colour.
- It is also switched on automatically while the plot is outside ย.10, and goes back to the user's choice once the plot is inside.
- Add a legend row: "ย.10 areas (2013 plan, unofficial digitisation)".
- No zone labels on the map: the basemap's fonts may not include Thai glyphs.

**Not in scope:** rules for any other zone. Those stay "not covered", by the brief's "one zone, done properly".

### 10.6 Optional: a reality check against real towers (notes only)

**Purpose:** test our reading of the law against what was actually built around the default plot. This is evidence for the write-up, not a product feature.

**Rules for this item:**
- Nothing ships in the app. No preset, no label, no verdict on a named building anywhere in the UI, the exports or the screenshots.
- The result is one section in `app/NOTES.md`, "Reality check (2026-12-0x)".
- It needs no tests, and it uses the existing engine as it is.

**Method:**
1. Pick 3–5 towers in the mapped ย.10 area with a height tag or a known floor count. Suggested:
   - The Marque Sukhumvit (52 floors, tagged 222 m);
   - Hyde Heritage Thonglor (45 floors);
   - Waterford Diamond Tower (46 floors);
   - The Madison (tagged 140 m);
   - Fullerton (tagged 163 m).
2. For each, sketch a **likely plot** on the map: the parcel the building visibly sits on, between neighbours and the road. Record that it is a guess, and its area.
3. Run the plot through the app (or `computeSite` in a scratch script), with the road width estimated or measured from imagery, and note:
   - **H1:** does the road allow a high-rise at all?
   - **B2:** is the real height under the sky plane at the building's front?
   - **Z1:** is the footprint × floors (or the height ÷ 3.2 m × footprint) under 8 × the guessed plot?
   - **H3 / H4:** is there visibly about 6 m between the building and its boundaries?
4. For each disagreement, write the most likely reason. Mark it as a likely reason, not a finding:
   - permitted under the 1999 or 2006 plan;
   - a FAR bonus;
   - the plot is bigger than guessed (amalgamated parcels);
   - the height or floor count in OpenStreetMap is wrong;
   - or our reading of a rule, in which case link the open question (R-number).

**Wording:** the notes use the building names, because they are research notes. They never say a building is illegal. The conclusion is about the engine: "consistent", or "inconsistent; likely reason X".

## 11. Documentation to update

- `README.md` Features: undo/redo for the plot and settings, the bin for deleted designs, and the rotate tool (R) in the editor.
- `README.md` (limits): plots with holes and several parcels together aren't supported; your own designs aren't in share links (send the file).
- `app/NOTES.md`: the `deletedAt` field and the 30-day purge; the gap fixes of §10; the decision to leave out design versions and drafts, and why (deadline scope).
