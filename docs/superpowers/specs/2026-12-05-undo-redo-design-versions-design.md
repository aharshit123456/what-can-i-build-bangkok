# Undo/redo, design versions, the bin, editor drafts and the rotate tool: design

Date: 2026-12-05. Deadline for the assignment: 2026-12-06 23:55 UTC.
Builds on `2026-12-05-design-library-editor-import-agent-design.md`. This spec replaces that spec's §5 "Undo/redo" line and the storage format of §4 "My designs".

## Goal

Work in the tool should never be lost by accident, and every change should be reversible:

1. **Undo/redo outside the editor:** for the plot and the settings (dragging corners, reset, draw new, import, road width, frontage, building type, design parameters).
2. **Undo/redo inside the editor:** kept as it is (in memory, cap 50). Cmd+Z goes to the editor while it is open and to the app otherwise.
3. **Versions of each saved design:** every Save adds a version with an optional note. Versions can be viewed, compared with the current one, restored and edited from.
4. **A bin:** deleting a design moves it to a bin; a toast offers Undo; the bin can restore it.
5. **Editor drafts:** unsaved editor work survives a reload, a crash or a closed tab, and the app offers to restore it.
6. **A rotate tool (R key):** rotates a band (a component) or the whole building in the editor, by dragging a handle or typing an angle. Today outlines can only be changed by dragging corners.

## Decisions (from the user)

| Question | Decision |
|---|---|
| What "version control" means | Versions of each design, plus a bin. No whole-project snapshots, no branch/merge |
| Where Cmd+Z works | The editor (design edits) and the main view (plot and settings). Deleting or renaming designs is undone through the toast and the bin, not Cmd+Z |
| When a version is made | On Save, with an optional note. Plus a draft autosave of the open editor that survives a reload |
| Rotate | An R-key tool for buildings and their components (bands), not only corner dragging |

## Non-goals

- Whole-project snapshots, branches, merges.
- Persisting the undo stacks across a reload. The URL already restores the current plot and settings; the editor draft restores the current design.
- Undo for view state: camera, layers, selection, gallery, guide, plan view, orbit.
- Syncing between devices. Everything stays in this browser's `localStorage`.
- Version history inside the `.bkk-design.json` export (the export is the current version; see §9, P2).
- Rotating the plot. The plot is the land; only designs rotate.

## Before you start

- The guided editor (`app/src/editor/`, plus its wiring in `App.tsx` and `MapView.tsx`) is being written by another session and is uncommitted at the time of writing. **Start after that work is committed**, then build on it. Don't rewrite its band operations or fixes.
- Don't push to `main` (it deploys). Run tests only when the user allows it.

## 1. A generic history module: `app/src/history/history.ts`

Move the editor's `History` out of `editorState.ts` and make it generic, so the editor and the app share one tested implementation.

```ts
export interface Step<T> { state: T; label: string; at: number }
export interface History<T> { past: Step<T>[]; present: Step<T>; future: Step<T>[]; cap: number }

startHistory<T>(state: T, cap: number): History<T>
push<T>(h, state: T, label: string, opts?: { coalesceKey?: string; windowMs?: number }): History<T>
replace<T>(h, state: T): History<T>          // change the present without a new step (during a drag)
undo<T>(h): History<T>
redo<T>(h): History<T>
canUndo / canRedo / undoLabel / redoLabel
```

- `push` with the same `state` object as the present is a no-op.
- **Coalescing:** if `coalesceKey` equals the present step's key and the present step is younger than `windowMs` (default 1000 ms), the present is replaced instead of a new step being added. It's used for typing in number fields and for spinner clicks, so "6 → 7 → 8 → 12" becomes one step, "Road width 6 → 12 m".
- Labels are shown in the button tooltips: "Undo: move corner", "Redo: building type: hotel".
- `editorState.ts` re-exports a `History<EditDesign>` wrapper so existing editor tests keep their meaning (cap stays 50; labels come from the operation: "Clip band 2 to the envelope", "Add band above Podium", "Delete band Tower", "Edit outline of Tower", and so on).

## 2. Undo/redo in the main view: `app/src/history/useWorkHistory.ts`

### 2.1 What is in a step

```ts
interface WorkState {
  plot: LngLat[];
  edgeOverride: number | null;
  wOverride: number | null;
  options: EngineOptions;   // building type and engine options
  dp: DesignParams;          // unit size, floor heights, etc.
}
```

These five values become one piece of state held by `useWorkHistory` (cap 100). App reads them from `history.present.state` instead of five separate `useState`s. The setters become actions that push a labelled step:

| Action | Label | Step rule |
|---|---|---|
| Drag a corner or an edge midpoint, drag the plot | "Move corner", "Add corner", "Move plot" | one step per gesture (see 2.2) |
| Delete a corner (terra-draw right-click) | "Delete corner" | one step |
| Draw new plot (on finish) | "Draw new plot" | one step |
| Reset to default plot | "Reset plot" | one step |
| Import a plot (coordinates, GeoJSON, KML) | "Import plot" | one step |
| Road width typed or reset to the estimate | "Road width 6 → 12 m" / "Road width: estimate" | coalesce key `w` |
| Frontage edge chosen | "Frontage: edge 3" | one step |
| Building type | "Building type: hotel" | one step |
| A design parameter | "Unit size 60 → 45 m²" | coalesce key `dp.<field>` |
| Restore an editor draft for another plot (§5) | "Restore draft plot" | one step |

The derived rules stay part of the action, not effects, so undo restores exactly what was recorded:

- `onPlotChange` already clears `edgeOverride` when the vertex count changes. Keep that inside the plot action's new state.
- **The effect that resets a manual road width when the governing road changes** (`lastRoad` ref in `App.tsx`) must not run after an undo or redo, or it would wipe the width the undo just restored. Move it into the plot and frontage actions: compute the new governing road for the new state, and clear `wOverride` in that same step if it changed. Delete the effect. Add a test (§10).

### 2.2 Plot gestures

`MapView` emits `onPlotChange` once per animation frame while a corner is dragged. One drag must be one step:

- The first change after the plot was idle opens a step (`push`); further changes in the same gesture use `replace`.
- The gesture ends on terra-draw's select-mode `finish` event (its context names the action: drag coordinate, drag feature, insert midpoint, delete coordinate), with a fallback of 400 ms without changes. The next change opens a new step.
- A rejected ring (self-intersecting, too many vertices) never enters the history. The existing "keeping the last valid plot" message stays.

### 2.3 Undo puts the plot back on the map

Undo and redo change `plot` in the history; the map must show it. Use the existing `load = { ring, token }` mechanism to push the ring into terra-draw, with a flag so this reload:

- **does not move the camera** (no fit-to-plot on undo), and
- **does not emit `onPlotChange` back** into the history. Guard with a "restoring" ref, checked in `onPlotChange`.

### 2.4 Controls

- **Buttons:** ↶ ↷ in the panel header, next to the existing header controls, disabled when there is nothing to undo or redo. Tooltip and `aria-label`: "Undo: move corner (⌘Z)" (Ctrl on Windows and Linux).
- **Keyboard:** one global handler in `App`, replacing the editor's own listener in `useEditor.ts`:
  - Cmd/Ctrl+Z → undo; Shift+Cmd/Ctrl+Z and Ctrl+Y → redo;
  - when the editor is open, the editor's history; otherwise the work history;
  - ignored while focus is in an `input`, `textarea`, `select` or contenteditable (they keep their own text undo);
  - ignored while a terra-draw polygon is being drawn (draw mode); Escape still cancels the drawing.
  - Put the routing rule in a pure function `routeUndo(e, { editorOpen, drawing })`, so it can be tested.
- After an undo, a short status line under the header says what was undone ("Undid: reset plot"), using the existing message area. No modal.
- The share URL keeps following the present state; undo updates it like any edit.

## 3. Design versions and the bin: storage v2

### 3.1 Format (`app/src/design/mine.ts`)

New key `bkk-designs-v2`:

```ts
interface Version {
  n: number;                 // 1, 2, 3 …: never reused, even after pruning
  file: DesignFile;          // the bkk-design v1 file, exactly as exported
  savedAt: string;           // ISO time
  note: string;              // optional, ≤ 120 chars; default notes below
  basedOn: number | null;    // the version the edit started from
  summary: {                 // the result when it was saved, shown in the list
    status: 'pass' | 'conditional' | 'fail';
    far: number; storeys: number; height: number;
    failing: string[];       // rule codes, e.g. ["B2", "Z4"]
    use: string; W: number;  // the building type and road width it was checked with
  };
}
interface MyDesign {
  id: string;                // `my-<n>`, unchanged
  plot: string;              // plotHashOf, unchanged
  name: string;              // design name (rename changes this and the head file's name)
  versions: Version[];       // oldest first
  head: number;              // n of the current version
  added: string;
  deletedAt?: string;        // set = in the bin
}
```

- **Migration:** on load, if `bkk-designs-v2` is missing and `bkk-designs-v1` exists, convert each entry into a design with one version (`n: 1`, note "imported from earlier save", summary computed on the first evaluation, `basedOn: null`), write v2, and leave v1 in place for one release (don't delete it). Invalid entries are dropped as today.
- **Cap:** 20 versions per design. When the 21st is added, drop the oldest version that is neither v1 nor the head. The list then shows "Earlier versions removed (v2–v4)". Never drop silently without that line.
- **No empty versions:** if the file to save is identical (deep equality of the JSON) to the head's, Save is disabled and says "No changes since vN".
- **Storage full:** `saveAll` returns false on a quota error (it already catches). Show a persistent message: "Browser storage is full: the last save was not kept. Download the design (↓) or delete old designs from the bin." The in-memory state keeps the version, so it can be downloaded. Never prune automatically to make room.
- **Purge:** designs in the bin longer than 30 days are removed on load.

### 3.2 Operations (pure, in `mine.ts`, all tested)

| Function | Does |
|---|---|
| `createDesign(all, plot, file, note, summary)` | new design with v1, head 1 |
| `addVersion(all, id, file, note, basedOn, summary)` | new version n = max + 1, head = n |
| `restoreVersion(all, id, n)` | **non-destructive:** copies version n as a new version on top ("restored from v2"), head = new. History is never rewritten |
| `renameDesign(all, id, name)` | changes `name` and the head file's name; no new version |
| `trashDesign(all, id, now)` / `untrashDesign(all, id)` | set or clear `deletedAt` |
| `deleteForever(all, id)` | removes it; only offered in the bin |
| `emptyBin(all)` | removes everything in the bin |
| `headFile(d)`, `versionFile(d, n)` | lookups |

### 3.3 Saving from the editor

`saveEdit` in `App.tsx` changes from "replace the file" to:

- Editing a saved design (`mine:<id>` or one saved in this session): **Save** adds a version to that design. The button reads "Save as v4" and has an optional note field beside it (placeholder "What changed? (optional)"). The default note when left empty is derived: "edited in the editor", or "from v2" when started from an older version.
- Started from a preset, blank or import: **Save** creates a new design (v1, note "from preset ‹name›", "blank" or "imported ‹file name›").
- **Save as copy:** creates a new design from the current editor state (v1, note "copy of ‹name› v3").
- The summary is the editor's live `evaluateEdit` result at the moment of saving, so it costs nothing extra.

### 3.4 Share links and views

- `sel=my-3` keeps meaning the head version of `my-3`.
- A specific version is addressed as `my-3@2` (`DesignId` parsing in one helper, `parseDesignRef`). It is used by View and Compare in the history list and may appear in the URL. An unknown version or a design in the bin falls back to "design not found" as today.
- Designs in the bin are not in the library, the gallery or the ranking.

## 4. UI

### 4.1 My designs: history per design

In the existing *My designs* list, each design row shows its version: `Courtyard  v3  PASS  FAR 4.6`. A disclosure "History (3)" expands:

```
v3  PASS         FAR 4.6  7 st  12:58  "trimmed top 2 floors"     (current)
v2  FAIL  B2     FAR 4.9  9 st  12:41  "from v1"                  [View] [Compare] [Restore] [Edit from here]
v1  FAIL  B2 Z4  FAR 5.2 10 st  12:30  "from preset Tower on podium"
Earlier versions removed (v2–v4)        ← only when pruned
```

- The status chips are the **live** result on the current plot and settings, computed lazily when the list is expanded (about 5 ms per version, 20 at most). If it differs from the summary at save time, an info mark says "When saved (W 12 m, condominium): PASS".
- **View:** selects `my-3@2` and shows it in 3D with its checklist, like any design.
- **Compare:** opens the existing side-by-side compare of `my-3@2` and the head (only the differing checks are listed).
- **Restore:** `restoreVersion`, then a toast "Restored v2 as v4. Undo", where Undo makes another version that copies v3 back. Restoring stays non-destructive.
- **Edit from here:** opens the editor on that version (`from: mine:my-3@2`); its Save adds a new version on top.
- Rule codes in the chips use the existing `RuleChip`.

### 4.2 Delete, the toast and the bin

- **Delete** on a design → `trashDesign`; the selection and compare are cleared if they pointed at it; toast: "Moved ‘Courtyard’ to the bin. Undo" (8 s). Undo = `untrashDesign`.
- At the bottom of *My designs*: "Bin (2)" disclosure, listing name, deleted time, versions; buttons **Restore** and **Delete forever**. "Empty bin" at the end of the list. **Delete forever** and **Empty bin** ask in place ("Delete forever? This can't be undone. [Delete] [Cancel]"), not with `window.confirm`.
- **Rename:** a toast "Renamed to ‘Courtyard B’. Undo".

### 4.3 The toast

Add one small toast component, `ui/Toast.tsx`: one message at a time, with an optional action button and auto-dismiss. It lives in an `aria-live="polite"` region. Reuse it for the editor's "Applied: … Undo" messages if that is a small change; otherwise leave the editor's own message line alone.

## 5. Editor drafts

- **Key:** `bkk-editor-draft-v1`; one draft at a time.
  ```ts
  interface EditorDraft { plotHash: string; plot: LngLat[]; design: EditDesign; savedId: string | null; baseVersion: number | null; at: string }
  ```
- **Written:** whenever the editor session is dirty, debounced 1 s after the last change, and on `pagehide`. Writing it must never block or throw. On a quota error, skip it and show nothing.
- **Cleared:** on Save, on Discard, and when the editor is closed without changes.
- **Offered:** when the app loads, or the editor is closed, and a draft exists, show a banner at the top of the panel: "Unsaved design ‘Courtyard’ from 12:58. [Restore] [Discard]".
  - Restore opens the editor with the draft's design, `savedId` and `baseVersion`, marked dirty.
  - If the draft's `plotHash` differs from the current plot, the banner says "(for another plot)", and Restore first switches the plot. That is one work-history step, "Restore draft plot", so it can be undone.
- The browser's leave-page warning stays as it is (`useEditor.ts`).
- The editor's undo history is not saved with the draft. A restored draft starts a fresh history.

## 6. Rotate tool (R)

### 6.1 What it rotates

In the editor, the **selection** is either one band (a component: the podium, the tower, the shops) or **the whole building** (every band):

- Clicking a band card, or its outline on the map, selects that band, as today.
- A new **"Whole building"** button above the band list (key **A**) selects all bands.
- **R** starts rotating the selection about a pivot:
  - for one band, the centroid of its outline;
  - for the whole building, the centroid of the largest ground-level band.

  All bands of the whole building turn together about that one pivot, so they stay stacked.
- Outlines and holes rotate; z0, floors, floor heights and uses don't change.
- Outside the editor, R does nothing. Starters and saved designs are changed through the editor, so a rotation is always undoable and saveable. The plot never rotates.

### 6.2 How it works for the user

- **Keyboard:**
  - **R:** enter rotate mode.
  - **Move the mouse:** rotates live around the pivot. The angle is the mouse's bearing from the pivot on the ground, relative to where it was when R was pressed.
  - **Shift:** snap to 15° steps.
  - **Type a number** (with an optional minus sign), e.g. `R 30 Enter`: sets the angle exactly.
  - **Enter or click:** confirm.
  - **Esc or right-click:** cancel and put the outline back.
  - Use R with no modifiers only. Cmd+R and Ctrl+R must still reload the page. Ignore R while focus is in an input.
- **On the map:**
  - while rotating, draw a thin line from the pivot to the cursor, an arc from the start bearing, and the angle as a label ("+30°");
  - draw the selected outline in the selection colour as it turns;
  - pause map panning and rotation (MapLibre `dragPan`, `dragRotate`) and turn them back on when the rotation is confirmed or cancelled.
- **In the panel:** for the selection, an **Angle** row:
  - a number field ("Rotate by [ 0 ]°" + Apply) for people who don't use the keyboard;
  - **↺ 90°** and **↻ 90°** buttons;
  - **Align to frontage:** rotates so the selection's longest edge is parallel to the frontage edge, using the smallest rotation that does it;
  - the hint "Press R to rotate on the map, Shift for 15° steps".
- **Live check:** the checklist updates while rotating, throttled to at most every 100 ms (spec §5 of the editor spec), and fully on confirm. A rotation that pushes a band outside the envelope shows the failing rows as usual. "Clip band X to the envelope" is the fix.

### 6.3 Under the hood

- **Pure functions** in `editor/transform.ts`, in local metres:
  ```ts
  rotateRing(r: Vec2[], deg: number, pivot: Vec2): Vec2[]
  rotateBand(b: EditBand, deg: number, pivot: Vec2): EditBand          // outline + holes
  rotateBands(d: EditDesign, idx: number[] | 'all', deg: number): EditDesign
  pivotOf(d: EditDesign, sel: number | 'all'): Vec2
  angleToAlign(ring: Vec2[], frontEdgeDir: Vec2): number               // smallest signed angle
  snapAngle(deg: number, step = 15): number
  ```
  Angles are in degrees, counter-clockwise positive in local metres. On screen, + is shown as anticlockwise.
- **Pointer:** convert pointer positions with `map.unproject` to lng/lat, then to local metres with `LocalFrame.toLocal`, then `atan2` about the pivot. This works at any pitch and bearing of the map.
- **Drawing:** while rotating, the overlay (line, arc, label) is a GeoJSON source and line layer on the map, updated per animation frame. The rotated outline goes through the same route that shows the selected band outline today (the band's terra-draw feature, replaced without emitting `onBandChange`).
- **Turn off terra-draw's own rotate and scale:** `keyEvents: { rotate: null, scale: null }`. Its default rotate key is Ctrl+R, which collides with reload.
- **Undo:**
  - one rotation is one editor history step: `push` on confirm and `replace` during the gesture;
  - labels: "Rotate Tower 30°", "Rotate building −90°", "Align Podium to frontage";
  - cancel restores the state from before R without adding a step.
- **Rotating about a fixed pivot keeps area exactly.** Validity checks still run on confirm with `validOutline`. Rotation cannot create a self-intersection, but floating-point noise could, so check anyway.

## 7. Errors and edge cases

| Case | Behaviour |
|---|---|
| Storage blocked (private mode, disabled) | Everything works in memory. A one-time note under *My designs*: "This browser is not keeping data: download designs to keep them." |
| Quota full on save | §3.1 message; nothing pruned |
| Corrupt v2 data | Drop invalid designs or versions; keep the rest; never fatal |
| Two tabs open | Listen to the `storage` event and reload `mine` from storage. Writes are read-modify-write, through `updateMine(fn)`, which reads the latest stored array first, so two tabs adding versions to different designs both survive. Same-design races: last write wins (acceptable) |
| Undo while the plot is being dragged | Ignored until the gesture ends |
| Undo to a plot whose designs differ | *My designs* follows the plot hash, as today; designs of other plots are kept, just not shown |
| Version of a design checked on a different building type | Live status uses the current type; the save-time summary is in the tooltip |
| R pressed with no band selected | Rotates the whole building; the hint says so |
| R pressed while dragging a corner or drawing | Ignored |
| Rotating a band of an auto-stacked tower | Only its outline turns; stacking is unchanged |
| Map rotated (bearing) or pitched | Angles are measured on the ground in local metres, so they are correct at any view |
| `my-3@7` in a link when v7 was pruned | "design not found" message as today; the URL falls back to `my-3` |

## 8. Files

| File | Change |
|---|---|
| `app/src/history/history.ts` (new) | generic history (§1) |
| `app/src/history/useWorkHistory.ts` (new) | `WorkState`, actions, plot gesture coalescing (§2) |
| `app/src/history/routeUndo.ts` (new) | keyboard routing (§2.4) |
| `app/src/history/drafts.ts` (new) | draft read/write/clear (§5) |
| `app/src/editor/editorState.ts`, `useEditor.ts` | use `history.ts`; labels; remove the keydown listener (moved to App); draft writes |
| `app/src/design/mine.ts` | v2 format, migration, operations (§3) |
| `app/src/App.tsx` | WorkState from the history; actions; road-width reset moved into actions; save as version; trash; toast; draft banner |
| `app/src/map/MapView.tsx` | gesture end signal (`onPlotGestureEnd`); load without camera fit and without re-emit |
| `app/src/ui/MyDesigns` (wherever the list lives today) | version label, history list, bin |
| `app/src/ui/Toast.tsx` (new) | toast |
| `app/src/editor/transform.ts` (new) | rotate, pivot, align, snap (§6.3) |
| `app/src/editor/useRotate.ts` (new) | R-mode state machine: keys, pointer, typed angle, confirm/cancel |
| `app/src/editor/Editor.tsx`, `BandList.tsx` | "Whole building" selection, Angle row |
| `app/src/map/MapView.tsx` (also) | rotate overlay layer; pause map drag during rotate; terra-draw rotate/scale keys off |

## 9. Priorities and cut lines

Time now: 2026-12-05 11:30 UTC.

| Priority | Scope | Estimate | Cut line |
|---|---|---|---|
| **P0** | §1 generic history; §2 work undo/redo with gesture coalescing, keyboard routing, buttons; §3.1–3.3 storage v2 with migration, versions on Save, Save as copy; §4.2 delete → bin + toast Undo | 4–5 h | 2026-12-06 08:00 UTC |
| **P0** | §6 rotate tool: R key with live drag, Shift snap, typed angle, Esc; whole building / band selection; ±90° buttons; one undo step per rotation | 2–3 h | 2026-12-06 10:00 UTC |
| **P1** | §6.2 "Align to frontage"; §4.1 history list (View, Compare, Restore, Edit from here); §5 editor drafts; two-tab `storage` sync | 3 h | 2026-12-06 14:00 UTC |
| **P2** | export all versions of a design (array of `bkk-design` files in one JSON); version notes editable after saving | 1 h | only if time is left |

If P1 is cut, the README must not claim version history beyond what ships.

## 10. Tests (write them; run only when the user allows)

- `history/history.test.ts`: push, undo, redo, redo cleared by a new push, cap, `replace`, coalescing inside and outside the window, a push of the same object is a no-op, labels.
- `history/useWorkHistory.test.ts` (pure parts): a drag of 30 frames = one step; delete corner = one step; a rejected ring adds nothing; **undoing a plot change restores `wOverride` and the road-width reset does not fire**; vertex-count change clears `edgeOverride` in the same step.
- `history/routeUndo.test.ts`: editor open vs closed; focus in an input; draw mode; Shift and Ctrl+Y.
- `design/mine.test.ts`: v1 → v2 migration (ids kept, one version each); `addVersion` numbering; cap 20 keeps v1 and the head and reports the removed range; `restoreVersion` adds a version and never rewrites; identical save rejected; trash, untrash, purge after 30 days, delete forever; quota failure leaves state intact; corrupt entries dropped.
- `history/drafts.test.ts`: written only when dirty; cleared on save and discard; plot hash mismatch flagged.
- `editor/transform.test.ts`: rotating by 360° gives back the outline; rotating by 90° four times gives back the outline; area is unchanged; holes rotate with the outline; a whole-building rotation keeps every band's offset from the pivot; `angleToAlign` returns the smallest signed angle and the aligned edge is parallel; `snapAngle`.
- `editor/useRotate` (pure reducer): R → typed "-30" → Enter gives −30°; Esc restores and adds no history step; R with Cmd or Ctrl is ignored; R inside an input is ignored.
- Existing editor tests keep passing after the move to `history.ts`.
- `scripts/breakit.mjs`: new scenarios:
  - drag a corner, undo, redo, check the plot and the area;
  - reset the plot, then undo;
  - save a design twice, restore v1, check that v3 exists;
  - delete a design, Undo from the toast;
  - reload with an unsaved editor draft, then Restore;
  - in the editor, select the tower, press R, type 90, press Enter; check the outline turned and the checklist re-ran; Cmd+Z puts it back.

## 11. Documentation to update

- `README.md` Features: undo/redo for the plot and settings, design versions and the bin (and drafts if P1 ships), and the rotate tool (R) in the editor.
- `app/NOTES.md`: the storage v2 format, the migration, the 20-version cap and the 30-day bin.
