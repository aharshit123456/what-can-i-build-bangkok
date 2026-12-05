// The seven-step spotlight guide. Each step points at a `data-guide` element and moves on by itself when the
// user does the thing it describes (a check on app state), or with Next.
import type { Controls } from './controls';

/** The slice of app state the guide watches to know a step was done. */
export interface Watch {
  use: string;
  /** changes whenever the plot geometry changes (drawn, imported, edited) */
  plotKey: string;
  w: number;
  selected: string | null;
  /** the assumption options, without the building type */
  assumptionsKey: string;
}

export interface GuideStep {
  id: string;
  target: string;
  title: string;
  body: string;
  /** did the user do this step's action? (compares state on entering the step with now) */
  advance?: (entry: Watch, now: Watch) => boolean;
  onEnter?: (c: Controls) => void;
  /** short label for the action that moves the step on, shown in the tip card */
  doThis?: string;
}

export const GUIDE: GuideStep[] = [
  {
    id: 'type', target: 'type',
    title: 'What are you building?',
    body: 'Pick a building type. Open space, parking, the EIA trigger and the size limits all change with it.',
    doThis: 'Change the type',
    advance: (a, b) => a.use !== b.use,
  },
  {
    id: 'plot', target: 'plot',
    title: 'Your plot',
    body: 'Use your real plot: draw it on the map, paste corner coordinates (lat/lng or UTM from a survey), or drop a GeoJSON or KML file anywhere on the page.',
    doThis: 'Draw, paste or drop a plot · or Next to keep the example',
    advance: (a, b) => a.plotKey !== b.plotKey,
    onEnter: (c) => c.openImport(true),
  },
  {
    id: 'road', target: 'road',
    title: 'The road decides most of it',
    body: 'Most rules hang on the road the plot faces. Its width is estimated from map data, so set the real one. Try 12 m and watch the tower appear.',
    doThis: 'Move the W slider',
    advance: (a, b) => a.w !== b.w,
  },
  {
    id: 'designs', target: 'designs',
    title: 'Read the verdict',
    body: 'Each design has a checklist. Red rows are the reasons it fails; “binding” marks the rule that stopped it growing. For design B, the Z4 box breaks down the planting shortfall.',
    doThis: 'Open a design',
    advance: (a, b) => a.selected !== b.selected,
    onEnter: (c) => c.select('B'),
  },
  {
    id: 'library', target: 'library',
    title: 'Browse 20 starters, or build your own',
    body: 'Every starter is placed on this plot and checked against the same rules; the best two that pass are pinned above. Open the gallery (▦ on the map) to see them all as pictures, click one to see it in 3D, and compare two. The “common mistakes” show which rule catches each error. Your own design files go under My designs.',
    doThis: 'Open a starter, here or in the gallery',
    advance: (a, b) => a.selected !== b.selected && !!b.selected && b.selected !== 'A' && b.selected !== 'B',
  },
  {
    id: 'assumptions', target: 'assumptions',
    title: 'Where the law is ambiguous',
    body: 'The tool shows the reading it chose. Flip one and watch the envelopes and designs change. Then try to break it: odd shapes, tiny or huge plots, extreme roads.',
    doThis: 'Flip an assumption',
    advance: (a, b) => a.assumptionsKey !== b.assumptionsKey,
  },
  {
    id: 'share', target: 'share',
    title: 'Share and export',
    body: 'Copy a link to this exact plot and settings, or download the 3D model (GLB, opens in Blender, SketchUp or Rhino) and the full checklist (CSV).',
  },
];

export function plotKeyOf(plot: [number, number][]): string {
  return plot.map(([x, y]) => `${x.toFixed(7)},${y.toFixed(7)}`).join(';');
}
