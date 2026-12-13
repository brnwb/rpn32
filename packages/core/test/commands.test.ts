import { describe, expect, test } from "vitest";
import { RpnCalculator } from "../src/index.js";

describe("command dispatch", () => {
  test("reports execution errors before later syntax errors and rolls back", () => {
    const calc = new RpnCalculator();
    const before = calc.execute("42").state;
    expect(() => calc.execute("1 0 / fix")).toThrow("divide by zero");
    expect(calc.state).toEqual(before);
  });

  test("uses the current base for storage arithmetic within a line", () => {
    const calc = new RpnCalculator();
    const { state } = calc.execute("7.5 sto A hex 2 sto / A dec 0.5 rcl + A");
    expect(state.variables.get("a")?.toString()).toBe("3");
    expect(state.stack[3].toString()).toBe("3.5");
  });

  test.each(["pow", "^", "10^x", "alog"])("reports the actual restricted alias %s", (alias) => {
    const calc = new RpnCalculator();
    expect(() => calc.execute(`hex 2 3 ${alias}`)).toThrow(`${alias} is unavailable in hex mode`);
  });

  test("resolves angle mode separately for each calculator and command", () => {
    const first = new RpnCalculator();
    const second = new RpnCalculator();
    first.execute("grad");
    expect(second.execute("90 sin").state.stack[3].toString()).toBe("1");
    expect(first.execute("100 sin deg 90 sin +").state.stack[3].toString()).toBe("2");
  });
});
