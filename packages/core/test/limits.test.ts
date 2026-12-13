import { expect, test } from "vitest";
import {
  DisplayMode,
  MAX_EXPRESSION_LENGTH,
  RpnCalculator,
  RpnError,
  formatNumber,
} from "../src/index.js";
import { d } from "./support/calculator.js";

test("expression budgets include the boundary and preserve prior state on failure", () => {
  const calc = new RpnCalculator();
  calc.execute("1".padEnd(MAX_EXPRESSION_LENGTH));
  calc.execute("1 ".repeat(1024));
  calc.execute("1".padStart(1024, "0"));
  const before = calc.state;
  for (const input of [
    "2".padEnd(MAX_EXPRESSION_LENGTH + 1),
    "2 ".repeat(1025),
    "2".repeat(1025),
  ]) {
    expect(() => calc.execute(input)).toThrow(RpnError);
    expect(calc.state).toEqual(before);
  }
});

test("output budget rolls back a partial variable listing", () => {
  const calc = new RpnCalculator();
  calc.execute("1 sto A 2 sto B");
  expect(calc.execute("vars ".repeat(512)).outputs).toHaveLength(1024);
  const before = calc.state;
  expect(() => calc.execute("9 sto A " + "vars ".repeat(513))).toThrow("1024 outputs");
  expect(calc.state).toEqual(before);
  expect(calc.execute("").outputs).toEqual([]);
});

test("fraction rendering and rounding keep large exponents compact", () => {
  const calc = new RpnCalculator();
  const { display } = calc.execute("frac").state;
  expect(formatNumber(d("1e499"), display)).toBe("1" + "0".repeat(499));
  expect(formatNumber(d("-1e500"), display)).toBe("-1e+500");
  const { stack } = calc.execute("1e9000000000000000 rnd").state;
  expect(formatNumber(stack[3], display)).toBe("1e+9000000000000000");
  const before = calc.state;
  expect(() => calc.execute("1" + "0".repeat(500) + ".5 rnd")).toThrow("too large");
  expect(calc.state).toEqual(before);
});

test("public display settings enforce digit and denominator budgets", () => {
  const display = new RpnCalculator().state.display;
  for (const digits of [-1, 1.5, 12, Infinity, NaN]) {
    expect(() => formatNumber(d(1), { ...display, mode: DisplayMode.Fix, digits })).toThrow(
      RpnError,
    );
  }
  for (const maxDenominator of [0, -1, 1.5, 4096, Infinity, NaN]) {
    expect(() =>
      formatNumber(d(1), { ...display, fraction: { enabled: true, maxDenominator } }),
    ).toThrow(RpnError);
  }
});
