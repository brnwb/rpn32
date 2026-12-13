import { RpnError } from "./errors.js";
import { Decimal } from "./numeric.js";

export function combinations(n: Decimal, r: Decimal): Decimal {
  const { nValue, rValue } = probabilityInputs(n, r);
  const count = Math.min(rValue, nValue - rValue);
  let result = new Decimal(1);
  for (let index = 1; index <= count; index++) {
    result = result.times(nValue - count + index).div(index);
    if (result.e > 499) throw new RpnError("invalid operation (overflow)");
  }
  return result;
}

export function permutations(n: Decimal, r: Decimal): Decimal {
  const { nValue, rValue } = probabilityInputs(n, r);
  let result = new Decimal(1);
  for (let index = 0; index < rValue; index++) {
    result = result.times(nValue - index);
    if (result.e > 499) throw new RpnError("invalid operation (overflow)");
  }
  return result;
}

function probabilityInputs(n: Decimal, r: Decimal): { nValue: number; rValue: number } {
  if (!n.isInteger() || !r.isInteger() || n.isNegative() || r.isNegative() || r.gt(n)) {
    throw new RpnError(
      "probability operands require nonnegative integers with r no greater than n",
    );
  }
  if (n.gte("1e12")) {
    throw new RpnError("probability operands are out of range");
  }
  return { nValue: n.toNumber(), rValue: r.toNumber() };
}
