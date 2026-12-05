// Rules as data (spec 2026-12-05-rule-registry §3). Concepts are jurisdiction-neutral; instruments are legal documents;
// a rule instance is one clause applied to one concept, with its display code, sources, confidence and text.
import type { BuildingUse } from '../rules/uses';

export type ConceptGroup =
  | 'classification' | 'potential' | 'open_space' | 'setbacks' | 'envelope' | 'access'
  | 'parking' | 'use' | 'environment' | 'overlay' | 'geometry' | 'assumption';

export type DiagramId = 'sky_plane' | 'setbacks' | 'far' | 'open_space' | 'fire_ring' | 'access_corridor';

export interface Concept {
  /** dotted, lowercase, stable: 'envelope.sky_plane' */
  id: string;
  name: string;
  /** 1–2 sentences, no jargon: what it limits and why. True in any city. */
  plain: string;
  /** how this app measures it, generically */
  measure: string;
  /** other common names (general terminology only, never another city's legal value) */
  aka?: string[];
  diagram?: DiagramId;
  group: ConceptGroup;
}

export interface Instrument {
  /** 'th.mr33', 'th.bkk.plan2556', … */
  id: string;
  name: string;
  /** as cited on cards: 'MR 33', 'Bylaw 2544', 'Plan 2556' */
  short: string;
  nameLocal?: string;
  level: 'national' | 'state' | 'city' | 'plan' | 'overlay';
  territory: string;
  status: 'in_force' | 'draft' | 'repealed';
  /** ISO date, only if a research file states it (cited in `evidence`) */
  effectiveFrom?: string;
  effectiveTo?: string;
  /** repo paths (relative to the repo root) of the PDFs and translations */
  documents: { label: string; path: string }[];
  /** where we read it: 'research/01 §1.1 [S1]' */
  evidence: string;
  /** one line for the guide's Laws tab */
  summary?: string;
}

export type RuleKind = 'law' | 'assumption' | 'data_check' | 'flag';
export type Confidence = 'text' | 'secondary' | 'assumption';

export interface RuleInstance {
  /** '<instrument>/<key>', stable: 'th.bkk.plan2556/y10.far' */
  id: string;
  /** display code, unique within a jurisdiction: 'Z1', 'H4', 'G1' */
  code: string;
  /** other codes for the same instance (H6 → B3); old codes kept for lookups (P1 → G1) */
  aliases?: string[];
  concept: string;
  kind: RuleKind;
  title: string;
  /** first = primary; [] only for assumption / data_check / flag */
  sources: { instrument: string; clause: string }[];
  applies: { classes?: ('low' | 'high')[]; uses?: BuildingUse[]; zones?: string[] };
  /** human-readable value as encoded (today's RuleDef.value, unchanged) */
  value: string;
  /** the numbers behind the value */
  params?: Record<string, number | string | boolean>;
  /** for a developer, 1–3 sentences, "you / your building" */
  plain: string;
  /** how the app checks it, 1–2 sentences */
  how: string;
  confidence: Confidence;
  openQuestions?: string[];
  coverage: 'modelled' | 'partial' | 'not_modelled';
  note?: string;
}

export interface OpenQuestion {
  /** 'R18' (shown in the UI as "OQ R18") */
  id: string;
  title: string;
  question: string;
  ourReading: string;
  status: 'open' | 'decided' | 'resolved' | 'parked';
  where: string;
}

/** Everything the guide and the chips need for one jurisdiction (Part A: display; Part B adds the engine model). */
export interface JurisdictionRegistry {
  id: string;
  name: string;
  planName: string;
  zone: string;
  /** e.g. 'researched from primary texts' */
  coverageNote: string;
  instruments: Instrument[];
  /** display order */
  instances: RuleInstance[];
  /** code-prefix key for the A–Z tab */
  codeKey: { prefix: string; meaning: string }[];
}

export const CONFIDENCE_WORDS: Record<Confidence, string> = {
  text: 'legal text',
  secondary: 'secondary source',
  assumption: 'our assumption',
};
