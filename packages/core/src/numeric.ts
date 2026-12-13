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

export type NumberValue = Decimal;
export type UnaryOp = (x: NumberValue) => NumberValue;
export type BinaryOp = (a: NumberValue, b: NumberValue) => NumberValue;
export type PairOp = (y: NumberValue, x: NumberValue) => [NumberValue, NumberValue];

export const PI = new Decimal("3.14159265358979");
export const E = new Decimal("2.71828182845905");
export const ZERO = new Decimal(0);

const DECIMAL_NUMBER_TOKEN = /^[+-]?(?:(?:\d+(?:\.\d*)?)|(?:\.\d+))(?:e[+-]?\d+)?$/i;

export function parseDecimal(token: string): NumberValue | undefined {
  if (!DECIMAL_NUMBER_TOKEN.test(token)) return undefined;

  try {
    const value = new Decimal(token);
    return value.isFinite() ? value : undefined;
  } catch {
    return undefined;
  }
}
