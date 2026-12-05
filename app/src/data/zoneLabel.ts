// Plain-words zone names (undo-bin-rotate spec §10.5). The words come from the data's `category` only, so nothing is
// claimed about a zone beyond what the zoning file says.
const CATEGORY_WORDS: Record<string, string> = {
  residential_low: 'low-density residential',
  residential_medium: 'medium-density residential',
  residential_high: 'high-density residential',
  commercial: 'commercial',
  industrial: 'industrial',
  warehouse: 'warehouse',
  agriculture: 'agricultural',
  conservation: 'conservation',
};

/** "ย.9 · high-density residential"; an unknown category gives the code alone. */
export function zoneLabel(code: string, category: string | null | undefined): string {
  const w = category ? CATEGORY_WORDS[category] : undefined;
  return w ? `${code} · ${w}` : code;
}
/** "ย.9 (high-density residential)" for running text */
export function zoneInWords(code: string, category: string | null | undefined): string {
  const w = category ? CATEGORY_WORDS[category] : undefined;
  return w ? `${code} (${w})` : code;
}
