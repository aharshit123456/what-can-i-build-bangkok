// The one interface through which the tour, the guide and the test scripts drive the app.
import type { SiteResult, EngineOptions } from '../engine/types';
import type { DesignView, RevealKey } from '../map/ThreeLayer';
import type { CameraPreset, DesignId } from '../map/MapView';
import type { ViewMode } from '../share';

/** Imperative map handle (MapView fills it in). Camera moves resolve when the camera stops. */
export interface MapApi {
  flyTo(o: { center?: [number, number]; zoom?: number; pitch?: number; bearing?: number; duration: number }): Promise<void>;
  preset(p: CameraPreset, duration?: number): Promise<void>;
  setReveal(r: Partial<Record<RevealKey, number>>): void;
  getReveal(): Record<RevealKey, number>;
  /** accent line tracing the plot outline, t: 0..1 of the perimeter; null hides it */
  trace(t: number | null): void;
  pulseFrontage(on: boolean): void;
  /** fade the ground overlays (setback lines, road strip) for the reveal: 0..1 */
  setGroundOpacity(t: number): void;
  /** fade the plot fill / outline / frontage: 0..1 */
  setPlotOpacity(t: number): void;
  plotCenter(): [number, number];
  /** lng/lat → screen pixels (tests drag map handles with it) */
  project(p: [number, number]): [number, number];
  /** the drawing tool's features (tests) */
  drawn(): { id: string; selected: boolean; ring: [number, number][] }[];
  stopCamera(): void;
  /** a map layer exists and is visible (tests) */
  layerShown(id: string): boolean;
  /** call `f` when the user grabs the map; returns an unsubscribe */
  onUserInteract(f: () => void): () => void;
}

export interface AppSnapshot {
  w: number | null;
  selected: DesignId | null;
  view: ViewMode;
  showSky: boolean;
  showDesigns: boolean;
  showLabels: boolean;
  planView: boolean;
  options: EngineOptions;
}

export interface Controls {
  /** the map handle; only valid once ready() is true */
  readonly map: MapApi;
  /** map, data and the first engine results are all in */
  ready(): boolean;
  setW(w: number | null): void;
  select(id: DesignId | null): void;
  setView(v: ViewMode): void;
  setShow(s: Partial<Pick<AppSnapshot, 'showSky' | 'showDesigns' | 'showLabels'>>): void;
  setOrbit(on: boolean): void;
  setPlanView(on: boolean): void;
  setOptions(o: EngineOptions): void;
  openImport(open: boolean): void;
  /** the design gallery modal */
  openGallery(open: boolean): void;
  /** the rule guide drawer: a code to open it at, null for its start, false to close */
  openGuide(entry?: string | null | false): void;
  snapshot(): AppSnapshot;
  restore(s: AppSnapshot): void;
  /** latest engine results (after React has re-rendered) */
  read(): { site: SiteResult | null; A: DesignView | null; B: DesignView | null; roadName: string | null; wEstimated: boolean };
  /** resolves after the app has re-rendered with the latest state (two frames) */
  settle(): Promise<void>;
}

export const nextFrames = (n = 2) => new Promise<void>((res) => {
  const step = (k: number) => (k <= 0 ? res() : requestAnimationFrame(() => step(k - 1)));
  step(n);
});
