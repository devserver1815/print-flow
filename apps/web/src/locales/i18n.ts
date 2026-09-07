import devanagariStrings from './devanagari.json';

export type DevanagariDictionary = typeof devanagariStrings;

export const t = devanagariStrings;

/**
 * Converts English digits to Devanagari / Nepali digits (०-९)
 */
export function toNepaliDigits(input: number | string | null | undefined): string {
  if (input === null || input === undefined) return '';
  const str = input.toString();
  const nepaliDigits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
  return str.replace(/[0-9]/g, (digit) => nepaliDigits[parseInt(digit, 10)]);
}

/**
 * Formats a numeric currency amount into Nepali format: "रु. १,२५,०००"
 */
export function formatNepaliCurrency(amount: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount);
  return `${t.common.currency} ${toNepaliDigits(formatted)}`;
}
