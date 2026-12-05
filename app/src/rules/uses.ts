// Building types: what changes with the use (research/05-building-types.md; Z6 from 04-y10-deep-dive.md).
// Everything else (FAR, plan open space and planting, setbacks, sky plane, LOW/HIGH regimes) is the same
// for every use in ย.10. Confidence: T = read in the primary text, ? = a reading we chose (see notes).

export type BuildingUse = 'condo' | 'apartment' | 'mixed' | 'office' | 'retail' | 'hotel';

export interface UseProfile {
  id: BuildingUse;
  label: string;
  thai: string;
  /** B3: building-control open space as a share of the plot. Residential 30%, other buildings 10% (bylaw ข้อ 52(1)/(2), MR 33 ข้อ 6). */
  openSpaceShare: number;
  openSpaceNote: string;
  /** what a "unit" is for this use (units, rooms) or null if the use is measured only by area */
  unit: { singular: string; plural: string; defaultSize: number; sizeLabel: string } | null;
  /** mixed: the first storey (A) / first podium storey (B) is retail */
  groundRetail: boolean;
  /** short sentence for the panel */
  summary: string;
}

export const USES: Record<BuildingUse, UseProfile> = {
  condo: {
    id: 'condo', label: 'Condominium', thai: 'อาคารชุด', openSpaceShare: 0.3, openSpaceNote: 'residential: 30% of the plot (bylaw ข้อ 52(1))',
    unit: { singular: 'unit', plural: 'units', defaultSize: 45, sizeLabel: 'Unit size (all units)' }, groundRetail: false,
    summary: 'Allowed at any size in ย.10. Parking 1 per unit ≥ 60 m² or 1 per 120 m², whichever is more. EIA at ≥ 80 units or ≥ 4,000 m².',
  },
  apartment: {
    id: 'apartment', label: 'Rental apartment', thai: 'อาคารอยู่อาศัยรวม', openSpaceShare: 0.3, openSpaceNote: 'residential: 30% of the plot (bylaw ข้อ 52(1))',
    unit: { singular: 'unit', plural: 'units', defaultSize: 35, sizeLabel: 'Unit size (all units)' }, groundRetail: false,
    summary: 'Same rules as a condominium (bylaw ข้อ 83(3)/84(3) name both; EIA item 31 covers both).',
  },
  mixed: {
    id: 'mixed', label: 'Condo over ground-floor retail', thai: 'อาคารชุด + พาณิชยกรรม', openSpaceShare: 0.3, openSpaceNote: 'used as a residence too, so the residential 30% applies (bylaw ข้อ 52(2) last sentence)',
    unit: { singular: 'unit', plural: 'units', defaultSize: 45, sizeLabel: 'Unit size (residential units)' }, groundRetail: true,
    summary: 'Residential rules, plus the retail floor\'s own parking (1 per 20 m², department-store reading) and the Z6 retail gate if the retail exceeds 5,000 m².',
  },
  office: {
    id: 'office', label: 'Office', thai: 'สำนักงาน', openSpaceShare: 0.1, openSpaceNote: 'not residential: 10% of the plot (bylaw ข้อ 52(2))',
    unit: null, groundRetail: false,
    summary: 'Over 10,000 m² needs a road ≥ 12 m or a site within 500 m of a station (Z6). Parking 1 per 60 m². EIA if the building is ≥ 23 m or ≥ 10,000 m².',
  },
  retail: {
    id: 'retail', label: 'Retail / shopping', thai: 'พาณิชยกรรม', openSpaceShare: 0.1, openSpaceNote: 'not residential: 10% of the plot (bylaw ข้อ 52(2))',
    unit: null, groundRetail: false,
    summary: '5,000–10,000 m² needs a road ≥ 12 m, over 10,000 m² a road ≥ 16 m, or a station within 500 m (Z6). Parking 1 per 20 m² (department store). EIA if ≥ 23 m or ≥ 10,000 m².',
  },
  hotel: {
    id: 'hotel', label: 'Hotel', thai: 'โรงแรม', openSpaceShare: 0.1, openSpaceNote: 'public building: 10% of the plot (bylaw ข้อ 52(2)); 30% is arguable because a hotel is temporary residence (OQ R20)',
    unit: { singular: 'room', plural: 'rooms', defaultSize: 45, sizeLabel: 'Gross area per room' }, groundRetail: false,
    summary: 'Over 80 rooms needs a road ≥ 12 m or a station within 500 m (Z6). Parking by room bands, usually overtaken by 1 per 120 m². EIA at ≥ 80 rooms or ≥ 4,000 m².',
  },
};
export const USE_ORDER: BuildingUse[] = ['condo', 'apartment', 'mixed', 'hotel', 'office', 'retail'];

/** Per-use parking (bylaw ข้อ 84, each use rounded up), before the 1-per-120 m² comparison. */
export function perUseStalls(use: BuildingUse, useArea: number, units: number, condoUnitsCounted: number, retailArea: number): { stalls: number; note: string } {
  const retail = retailArea >= 300 ? Math.ceil(retailArea / 20 - 1e-9) : 0;
  switch (use) {
    case 'condo': case 'apartment':
      return { stalls: condoUnitsCounted, note: `1 per ${use === 'condo' ? 'condo' : 'apartment'} unit counted (${condoUnitsCounted})` };
    case 'mixed':
      return { stalls: condoUnitsCounted + retail, note: `${condoUnitsCounted} for units + ${retail} for ${Math.round(retailArea)} m² retail at 1/20 m²` };
    case 'office': {
      const n = useArea >= 300 ? Math.ceil(useArea / 60 - 1e-9) : 0;
      return { stalls: n, note: `office 1 per 60 m² (${n})` };
    }
    case 'retail': {
      const n = useArea >= 300 ? Math.ceil(useArea / 20 - 1e-9) : 0;
      return { stalls: n, note: `department store 1 per 20 m² (${n})` };
    }
    case 'hotel': {
      const R = units;
      const n = R <= 0 ? 0 : R <= 30 ? 10 : R <= 100 ? 10 + Math.ceil((R - 30) / 5 - 1e-9) : 24 + Math.ceil((R - 100) / 10 - 1e-9);
      return { stalls: n, note: `hotel room bands for ${R} rooms (${n}); halls not modelled` };
    }
  }
}

/**
 * Z6 (plan ข้อ 17(8)–(10), road test ข้อ 36, station ข้อ 37): the largest amount of the gated use allowed on
 * this road. Returned as floor area of that use (rooms × room size for hotels). Infinity = no gate.
 */
export function useGate(use: BuildingUse, W: number, nearStation: boolean, unitSize: number): { cap: number; limitText: string; note: string } {
  const none = { cap: Infinity, limitText: 'no use gate', note: '' };
  if (nearStation) {
    if (use === 'office' || use === 'retail' || use === 'hotel' || use === 'mixed') return { cap: Infinity, limitText: 'within 500 m of a station → no size limit', note: 'station distance confirmed by the user' };
    return none;
  }
  switch (use) {
    case 'hotel':
      return W >= 12 ? { cap: Infinity, limitText: 'road ≥ 12 m → any number of rooms', note: '' } : { cap: 80 * unitSize, limitText: `≤ 80 rooms (road ${W.toFixed(1)} m < 12 m, no station)`, note: 'more than 80 rooms needs a 12 m road or a station within 500 m' };
    case 'office':
      return W >= 12 ? { cap: Infinity, limitText: 'road ≥ 12 m → any size', note: '' } : { cap: 10000, limitText: `≤ 10,000 m² office (road ${W.toFixed(1)} m < 12 m, no station)`, note: 'more than 10,000 m² of office needs a 12 m road or a station within 500 m' };
    case 'retail': case 'mixed':
      if (W >= 16) return { cap: Infinity, limitText: 'road ≥ 16 m → any size', note: '' };
      if (W >= 12) return { cap: 10000, limitText: `≤ 10,000 m² retail (road ${W.toFixed(1)} m < 16 m)`, note: 'more than 10,000 m² of retail needs a 16 m road or a station within 500 m' };
      return { cap: 5000, limitText: `≤ 5,000 m² retail (road ${W.toFixed(1)} m < 12 m, no station)`, note: 'more than 5,000 m² of retail needs a 12 m road or a station within 500 m' };
    default:
      return none;
  }
}

/** EIA screening (MNRE 2566 + 2568 amendment): item 31 residential, item 30 hotel, item 27.2 commercial/office. */
export function eiaCheck(use: BuildingUse, useArea: number, units: number, slabHeight: number, totalFloorArea: number, retailArea: number): { flag: boolean; actual: string; limit: string } {
  switch (use) {
    case 'condo': case 'apartment': case 'mixed': {
      const big = units >= 80 || useArea >= 4000;
      const retailBig = use === 'mixed' && retailArea >= 10000;
      return { flag: big || retailBig, actual: `~${units} units, ${Math.round(useArea).toLocaleString('en-US')} m² residential`, limit: '≥ 80 units or ≥ 4,000 m² → EIA (item 31)' };
    }
    case 'hotel':
      return { flag: units >= 80 || useArea >= 4000, actual: `~${units} rooms, ${Math.round(useArea).toLocaleString('en-US')} m²`, limit: '≥ 80 rooms or ≥ 4,000 m² → EIA (item 30)' };
    case 'office': case 'retail':
      return { flag: slabHeight >= 23 || totalFloorArea >= 10000, actual: `${slabHeight.toFixed(1)} m, ${Math.round(totalFloorArea).toLocaleString('en-US')} m² total`, limit: 'building ≥ 23 m or ≥ 10,000 m² (whole building one use) → EIA (item 27.2)' };
  }
}
