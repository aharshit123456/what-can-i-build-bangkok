// When tower feasibility rests on an estimated road width (undo-bin-rotate spec §10.3). No new rule logic: it reads the
// high-rise design's H1 row and whether W was typed.
import type { DesignView } from '../map/ThreeLayer';
import { Y10 } from '../rules/y10';

export interface RoadPrompt { kind: 'fails' | 'passesIf'; text: string }

const fmt = (w: number) => String(Math.round(w * 10) / 10);

export function roadPrompt(view: DesignView | null, W: number, wIsUser: boolean, estimateDetail: string | null): RoadPrompt | null {
  if (wIsUser || !view) return null; // B may have no floors at all: no tower fits under H1
  const how = estimateDetail ? estimateDetail.replace(/^class default for highway=(\S+)$/, 'from the road class, $1') : 'no road found: default';
  const h1 = view.d.checklist.find((r) => r.id === 'H1');
  if (h1?.status === 'fail' && W < Y10.h1MinRoad) {
    return { kind: 'fails', text: `The road width is estimated (${fmt(W)} m, ${how}). A tower needs at least ${Y10.h1MinRoad} m. Measure the right-of-way, then` };
  }
  if (W >= Y10.h1MinRoad && view.d.floors.length && view.d.regime === 'HIGH' && view.v.status === 'pass') {
    return { kind: 'passesIf', text: `This tower passes only if the estimated ${fmt(W)} m road width is right.` };
  }
  return null;
}
