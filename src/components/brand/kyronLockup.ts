/** Sizes from the in-app lockup mockups (px, 1dp = 1px). */
export const KYRON_WORD_LIGHT = '#001149';
export const KYRON_WORD_DARK = '#E6E9EF';
export const KYRON_PLATE = '#EEF1F6';

/** Below this, the white swoosh disappears. Never the only brand signal. */
export const KYRON_SYMBOL_MIN = 32;
/** Sidebar is symbol-only and the rail is 96px wide. */
export const KYRON_RAIL_SYMBOL_MIN = 40;

export const KYRON_LOCKUP_SIZES = {
  /** Profile footer. Light symbol 32; dark plate 40. */
  sm: { symbol: 32, plate: 40, word: 20 },
  /** Dashboard, share card, landing bar. Light symbol 40; dark plate 48. */
  md: { symbol: 40, plate: 48, word: 26 },
  /** Stacked welcome, one step down from the auth hero. */
  lg: { symbol: 72, plate: 96, word: 34 },
  /** Auth and onboarding welcome, stacked. */
  xl: { symbol: 96, plate: 128, word: 40 },
  /** Desktop rail. Symbol stays at least 40px, including on the plate. */
  rail: { symbol: 40, plate: 54, word: 22 },
} as const;

export type KyronLockupSize = keyof typeof KYRON_LOCKUP_SIZES;
export type KyronLockupLayout = 'horizontal' | 'stacked' | 'symbol';
export type KyronLockupTone = 'light' | 'dark' | 'auto';

export function darkMarkPx(plate: number): number {
  return Math.round(plate * 0.75);
}

/**
 * Light: the symbol sits directly on the surface.
 * Dark: the plate is the outer box and the symbol is 75% of that side.
 * An isolated symbol never drops below 32px, and the rail never below 40px.
 */
export function lockupInk(
  size: KyronLockupSize,
  tone: 'light' | 'dark',
  layout: KyronLockupLayout,
): { box: number; mark: number } {
  const spec = KYRON_LOCKUP_SIZES[size];
  if (tone === 'light') return { box: spec.symbol, mark: spec.symbol };
  let mark = darkMarkPx(spec.plate);
  let plate: number = spec.plate;
  const floor = layout === 'symbol'
    ? Math.max(KYRON_SYMBOL_MIN, spec.symbol >= KYRON_RAIL_SYMBOL_MIN ? spec.symbol : KYRON_SYMBOL_MIN)
    : 0;
  if (floor > 0 && mark < floor) {
    mark = floor;
    plate = Math.round(mark / 0.75);
  }
  return { box: plate, mark };
}

export function parseCssColor(input: string): { r: number; g: number; b: number; a: number } | null {
  const legacy = input.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (legacy) {
    return {
      r: Number(legacy[1]),
      g: Number(legacy[2]),
      b: Number(legacy[3]),
      a: legacy[4] == null ? 1 : Number(legacy[4]),
    };
  }
  const modern = input.match(/^rgba?\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)\s*)?\)$/i);
  if (modern) {
    return {
      r: Number(modern[1]),
      g: Number(modern[2]),
      b: Number(modern[3]),
      a: modern[4] == null ? 1 : Number(modern[4]),
    };
  }
  return null;
}

export function relativeLuminance(r: number, g: number, b: number): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Nearest opaque ancestor. Null when the surface cannot be read. */
export function readSurfaceLuminance(start: HTMLElement | null): number | null {
  let el = start;
  while (el) {
    const parsed = parseCssColor(getComputedStyle(el).backgroundColor);
    if (parsed && parsed.a >= 0.5) return relativeLuminance(parsed.r, parsed.g, parsed.b);
    el = el.parentElement;
  }
  return null;
}

/**
 * The plate exists because the indigo base of the symbol is about 1.6:1 on #0E1218.
 * On a light surface the symbol stays bare and the word stays #001149.
 */
export function resolveKyronTone(
  requested: KyronLockupTone,
  surfaceLuminance: number | null,
): 'light' | 'dark' {
  if (requested === 'light' || requested === 'dark') return requested;
  if (surfaceLuminance == null) return 'light';
  return surfaceLuminance < 0.4 ? 'dark' : 'light';
}
