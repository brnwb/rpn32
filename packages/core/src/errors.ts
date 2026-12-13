import type { NumberValue } from "./numeric.js";

export class RpnError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RpnError";
  }
}

function requireFinite(result: NumberValue): void {
  if (!result.isFinite())
    throw new RpnError(result.isNaN() ? "invalid operation" : "invalid operation (overflow)");
}

export function evaluateOperation<T extends NumberValue | [NumberValue, NumberValue]>(
  op: () => T,
): T {
  let result: T;
  try {
    result = op();
  } catch (error) {
    throw normalizeMathError(error);
  }
  if (Array.isArray(result)) {
    for (const value of result) requireFinite(value);
  } else {
    requireFinite(result);
  }
  return result;
}

function normalizeMathError(error: unknown): unknown {
  if (error instanceof RpnError) return error;
  if (error instanceof Error && error.message.startsWith("[DecimalError] ")) {
    const message = error.message.slice("[DecimalError] ".length);
    return new RpnError(`invalid operation (${message.toLowerCase()})`);
  }
  return error;
}
