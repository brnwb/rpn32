import { describe, expect, test } from "vitest";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("store and recall variables", () => {
    const calc = new RpnCalculator();
    processLine(calc, "42 sto A clear rcl A");
    expectStack(calc, [ZERO, ZERO, ZERO, d(42)]);
  });

  test("store does not modify the stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 2 sto B");
    expectStack(calc, [ZERO, ZERO, d(1), d(2)]);
  });

  test("store enables stack lift", () => {
    const calc = new RpnCalculator();
    processLine(calc, "1 enter sto A 2");
    expectStack(calc, [ZERO, d(1), d(1), d(2)]);
  });

  test("recall lifts the stack and uninitialized variables recall zero", () => {
    const calc = new RpnCalculator();
    processLine(calc, "7 rcl C");
    expectStack(calc, [ZERO, ZERO, d(7), ZERO]);
  });

  test("storage arithmetic updates a variable without changing the stack or lastx", () => {
    const calc = new RpnCalculator();
    processLine(calc, "8 2 / 20 sto A 3 sto + A sto * A sto - A sto / A");

    expect(calc.variables.get("a")?.toString()).toBe("22");
    expectStack(calc, [ZERO, d(4), d(20), d(3)]);
    expect(calc.lastX.toString()).toBe("2");
  });

  test.each([
    ["+", "14"],
    ["-", "6"],
    ["*", "40"],
    ["/", "2.5"],
  ])("recall arithmetic %s changes only X and saves the previous X", (operator, expected) => {
    const calc = new RpnCalculator();
    processLine(calc, `4 sto A 1 2 10 rcl ${operator} A`);

    expectStack(calc, [d(4), d(1), d(2), d(expected)]);
    expect(calc.lastX.toString()).toBe("10");
    expect(calc.variables.get("a")?.toString()).toBe("4");
  });

  test("X-variable exchange leaves Y, Z, and T unchanged", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12 sto A 1 2 3 x<> A");

    expectStack(calc, [d(12), d(1), d(2), d(12)]);
    expect(calc.variables.get("a")?.toString()).toBe("3");
  });

  test("X-variable exchange enables stack lift", () => {
    const calc = new RpnCalculator();
    processLine(calc, "9 sto A 1 2 3 4 enter x<> A 5");

    expectStack(calc, [d(3), d(4), d(9), d(5)]);
    expect(calc.variables.get("a")?.toString()).toBe("4");
  });

  test("invalid variable arithmetic rolls back the whole expression", () => {
    const calc = new RpnCalculator();
    processLine(calc, "10 sto A 7");
    const before = calc.state;

    expect(() => processLine(calc, "0 sto / A")).toThrow("divide by zero");
    expect(calc.state).toEqual(before);
    expect(() => processLine(calc, "sto +")).toThrow("sto + requires a variable name");
    expect(calc.state).toEqual(before);
  });

  test("variable names are case-insensitive and include i", () => {
    const calc = new RpnCalculator();
    processLine(calc, "12 sto i clear rcl I");
    expectStack(calc, [ZERO, ZERO, ZERO, d(12)]);
  });

  test("invalid variable commands roll back the whole input line", () => {
    const calc = new RpnCalculator();
    processLine(calc, "20");
    expect(() => processLine(calc, "30 sto AA")).toThrow("variable name must be A through Z or i");
    expectStack(calc, [ZERO, ZERO, ZERO, d(20)]);
  });

  test("clear var clears variables without clearing the stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "42 sto A 7 clear var rcl A");
    expectStack(calc, [ZERO, d(42), d(7), ZERO]);
  });

  test("clear all clears stack lastx and variables", () => {
    const calc = new RpnCalculator();
    processLine(calc, "42 sto A 8 2 / clear all rcl A");
    expect(calc.lastX.eq(0)).toBe(true);
    expectStack(calc, [ZERO, ZERO, ZERO, ZERO]);
  });

  test("view shows a variable without changing the stack", () => {
    const calc = new RpnCalculator();
    processLine(calc, "42 sto A 123 view A");
    expect(calc.messages).toEqual(["A: 42"]);
    expectStack(calc, [ZERO, ZERO, d(42), d(123)]);
  });

  test("vars lists nonzero variables sorted by name with i last", () => {
    const calc = new RpnCalculator();
    processLine(calc, "3 sto C 1 sto A 2 sto i vars");
    expect(calc.messages).toEqual(["A: 1", "C: 3", "i: 2"]);
    expectStack(calc, [ZERO, d(3), d(1), d(2)]);
  });

  test("vars reports no variables when none are nonzero", () => {
    const calc = new RpnCalculator();
    processLine(calc, "vars");
    expect(calc.messages).toEqual(["no variables"]);
    expectStack(calc, [ZERO, ZERO, ZERO, ZERO]);
  });

  test("takeMessages returns and clears display messages", () => {
    const calc = new RpnCalculator();
    processLine(calc, "42 sto A view A");
    expect(calc.takeMessages()).toEqual(["A: 42"]);
    expect(calc.takeMessages()).toEqual([]);
    expectStack(calc, [ZERO, ZERO, ZERO, d(42)]);
  });
});
