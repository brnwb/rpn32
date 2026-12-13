import { describe, expect, test } from "vitest";
import { formatStack } from "../src/index.js";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("probability functions truncate operands in non-decimal modes", () => {
    const calc = new RpnCalculator();
    processLine(calc, "5.9 2.9 hex ncr");
    expect(calc.x.toString()).toBe("10");
    expect(formatStack(calc.stack, calc.display, { baseMode: calc.baseMode })).toBe("A");

    processLine(calc, "dec 5.9 2.9 oct npr");
    expect(calc.x.toString()).toBe("20");
    expect(formatStack(calc.stack, calc.display, { baseMode: calc.baseMode })).toBe("24");
  });

  test("probability functions validate truncated base-mode operands", () => {
    const negative = new RpnCalculator();
    processLine(negative, "-5.9 2 hex");
    const negativeState = negative.state;
    expect(() => processLine(negative, "ncr")).toThrow("probability operands require");
    expect(negative.state).toEqual(negativeState);

    const reversed = new RpnCalculator();
    processLine(reversed, "3.9 4.1 bin");
    const reversedState = reversed.state;
    expect(() => processLine(reversed, "ncr")).toThrow("probability operands require");
    expect(reversed.state).toEqual(reversedState);
  });

  test("base-mode probability results remain decimal values instead of clamping to 36 bits", () => {
    const tooBig = new RpnCalculator();
    processLine(tooBig, "40 20 hex ncr");
    expect(tooBig.x.toString()).toBe("137846528820");
    expect(formatStack(tooBig.stack, tooBig.display, { baseMode: tooBig.baseMode })).toBe(
      "Too Big",
    );
    processLine(tooBig, "dec");
    expect(formatStack(tooBig.stack, tooBig.display, { baseMode: tooBig.baseMode })).toBe(
      "137846528820",
    );

    const representable = new RpnCalculator();
    processLine(representable, "36 18 hex ncr");
    expect(representable.x.toString()).toBe("9075135300");
    expect(
      formatStack(representable.stack, representable.display, { baseMode: representable.baseMode }),
    ).toBe("21CEB9344");
  });

  test("combinations and permutations use n in Y and r in X", () => {
    const calc = new RpnCalculator();
    processLine(calc, "28 4 ncr 28 4 npr");
    expectStack(calc, [ZERO, ZERO, d(20475), d(491400)]);
    expect(calc.lastX.toString()).toBe("4");
  });

  test("probability functions stop when results exceed the HP numeric range", () => {
    const combinations = new RpnCalculator();
    processLine(combinations, "999999999999 499999999999");
    expect(() => processLine(combinations, "ncr")).toThrow("invalid operation (overflow)");

    const permutations = new RpnCalculator();
    processLine(permutations, "999999999999 499999999999");
    expect(() => processLine(permutations, "npr")).toThrow("invalid operation (overflow)");
  });

  test("probability functions reject n at the HP domain limit", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1000000000000 0");
    const before = calc.state;
    expect(() => processLine(calc, "ncr")).toThrow("probability operands are out of range");
    expect(calc.state).toEqual(before);
  });
});
