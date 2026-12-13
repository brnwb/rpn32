import { Decimal as DecimalJs } from "./vendor/decimal.js/decimal.mjs";

// The HP 32SII displays 12 significant digits and keeps a few guard digits
// internally. This is not a perfect emulation, but Decimal gets us much closer
// than JavaScript's binary floating point for calculator-style arithmetic.
export const INTERNAL_PRECISION = 15;

export type Decimal = DecimalJs;
export const Decimal = DecimalJs.clone({
  precision: INTERNAL_PRECISION,
  rounding: DecimalJs.ROUND_HALF_UP,
});
