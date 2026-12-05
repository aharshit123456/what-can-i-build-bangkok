// Available jurisdictions. The UI exposes only th.bangkok.
import type { JurisdictionRegistry } from '../regulation/types';
import { BANGKOK } from './th/bangkok/profile';

export const JURISDICTIONS: Record<string, JurisdictionRegistry> = { 'th.bangkok': BANGKOK };
export const DEFAULT_JURISDICTION = BANGKOK;
