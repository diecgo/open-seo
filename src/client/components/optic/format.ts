import type { CSSProperties } from "react";

const intFormat = new Intl.NumberFormat("es-ES");
const compactFormat = new Intl.NumberFormat("es-ES", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function fmtInt(value: number | null | undefined) {
  return value == null ? "–" : intFormat.format(value);
}

/** Compact counts for tight places: 8.1K, 1.2M. */
export function fmtCompact(value: number | null | undefined) {
  return value == null ? "–" : compactFormat.format(value);
}

const decimalFormat = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const positionFormat = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function fmtDecimal(value: number | null | undefined) {
  return value == null ? "–" : decimalFormat.format(value);
}

/** An average position, with one decimal: 7,7. */
export function fmtPosition(value: number | null | undefined) {
  return value == null ? "–" : positionFormat.format(value);
}

/** Inline custom properties, typed so React accepts them. */
export function cssVars(
  values: CSSProperties & Record<`--${string}`, string>,
): CSSProperties {
  return values;
}
