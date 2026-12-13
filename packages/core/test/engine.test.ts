import { describe, expect, test } from "vitest";
import type { Decimal } from "../src/vendor/decimal.js/decimal.mjs";
import {
  BaseMode,
  DisplayMode,
  RpnCalculator as PublicRpnCalculator,
  RpnError,
  formatNumber,
  formatStack,
  type NumberValue,
} from "../src/index.js";
import { d, ZERO, RpnCalculator, processLine, expectStack } from "./support/calculator.js";

describe("RpnCalculator", () => {
  test("failed expressions atomically restore all public state", () => {
    const calc = new RpnCalculator();
    calc.execute("8 2 / 42 sto A fix 2 frac 7 rad hex dec");
    const before = calc.state;
    expect(() => calc.execute("1 sto B grad bin view B nope")).toThrow("unknown token");
    expect(calc.state).toEqual(before);
    expect(calc.execute("vars").outputs.map((output) => output.type)).toEqual(["variable"]);
  });

  test("public Decimal settings cannot change calculator precision", () => {
    const first = new PublicRpnCalculator();
    const second = new PublicRpnCalculator();
    const { state, outputs } = first.execute("1 3 / sto A show");
    const show = outputs[0];
    if (show.type !== "show") throw new Error("expected show output");

    for (const value of [state.lastX, state.stack[3], state.variables.get("a")!, show.value]) {
      const PublicDecimal = value.constructor as Decimal.Constructor;
      const precision = PublicDecimal.precision;
      try {
        PublicDecimal.set({ precision: 3 });
        for (const calc of [first, second]) {
          const x = calc.execute("1 3 /").state.stack[3];
          expect(x.toString()).toBe("0.333333333333333");
          expect(x.div(3).toString()).toBe("0.111111111111111");
        }
      } finally {
        PublicDecimal.set({ precision });
      }
    }
  });

  test("state snapshots deeply detach mutable containers and settings", () => {
    const calc = new PublicRpnCalculator();
    calc.execute("1 2 fix 3 frac 7 42 sto A");
    const snapshot = calc.state;

    Object.assign(snapshot.stack, { 3: d(99) });
    (snapshot.display as { digits: number }).digits = 9;
    (snapshot.display.fraction as { maxDenominator: number }).maxDenominator = 2;
    (snapshot.variables as Map<string, NumberValue>).set("b", d(88));
    snapshot.stack[2].d[0] = 99;
    snapshot.lastX.d[0] = 99;
    snapshot.variables.get("a")!.d[0] = 99;

    const fresh = calc.state;
    expect(fresh.stack[3].toString()).toBe("42");
    expect(fresh.stack[2].toString()).toBe("2");
    expect(fresh.lastX.toString()).toBe("0");
    expect(fresh.display.digits).toBe(3);
    expect(fresh.display.fraction.maxDenominator).toBe(7);
    expect(fresh.variables.get("a")?.toString()).toBe("42");
    expect(fresh.variables.has("b")).toBe(false);
    expect(fresh.stack).not.toBe(snapshot.stack);
    expect(fresh.display).not.toBe(snapshot.display);
    expect(fresh.display.fraction).not.toBe(snapshot.display.fraction);
    expect(fresh.variables).not.toBe(snapshot.variables);
  });

  test("execute returns structured, execution-scoped variable output", () => {
    const calc = new PublicRpnCalculator();
    const viewed = calc.execute("42 sto A view A");
    expect(viewed.outputs).toHaveLength(1);
    expect(viewed.outputs[0]?.type).toBe("variable");
    expect(viewed.outputs[0]).toMatchObject({ type: "variable", name: "a" });
    if (viewed.outputs[0]?.type === "variable") viewed.outputs[0].value.d[0] = 99;
    expect(calc.state.variables.get("a")?.toString()).toBe("42");
    expect(calc.execute("1").outputs).toEqual([]);

    const empty = new PublicRpnCalculator().execute("vars");
    expect(empty.outputs).toEqual([{ type: "empty-variables" }]);
  });

  test("show emits a detached full-precision value without changing the display mode", () => {
    const calc = new PublicRpnCalculator();
    const result = calc.execute("10 3 / fix 2 show");

    expect(result.outputs).toHaveLength(1);
    expect(result.outputs[0]).toMatchObject({ type: "show", baseMode: BaseMode.Dec });
    expect(result.state.display.mode).toBe(DisplayMode.Fix);
    expect(formatStack(result.state.stack, result.state.display)).toBe("3.33");
    if (result.outputs[0]?.type === "show") {
      expect(formatNumber(result.outputs[0].value)).toBe("3.33333333333");
      result.outputs[0].value.d[0] = 99;
    }
    expect(calc.state.stack[3].toString()).toBe("3.33333333333333");
  });

  test("show captures the active base and preserves disabled stack lift", () => {
    const calc = new PublicRpnCalculator();
    const result = calc.execute("255 enter hex show 1");

    expect(result.outputs).toHaveLength(1);
    expect(result.outputs[0]).toMatchObject({ type: "show", baseMode: BaseMode.Hex });
    if (result.outputs[0]?.type === "show") {
      expect(formatNumber(result.outputs[0].value, undefined, result.outputs[0].baseMode)).toBe(
        "FF",
      );
    }
    expect(result.state.stack.map((value) => value.toString())).toEqual(["0", "0", "255", "1"]);
  });

  test("execution results remain detached from later executions", () => {
    const calc = new PublicRpnCalculator();
    const first = calc.execute("1");

    calc.execute("2");

    expect(first.state.stack[3].toString()).toBe("1");
    expect(calc.state.stack[3].toString()).toBe("2");
  });

  test("failed expressions do not leak partial output into later executions", () => {
    const calc = new PublicRpnCalculator();
    calc.execute("42 sto A");

    expect(() => calc.execute("view A nope")).toThrow('unknown token: "nope"');
    expect(calc.execute("1").outputs).toEqual([]);
  });

  test("unknown token rolls back the whole input line", () => {
    const calc = new RpnCalculator();
    processLine(calc, "20");

    expect(() => processLine(calc, "clear x")).toThrow('unknown token: "x"');
    expectStack(calc, [ZERO, ZERO, ZERO, d(20)]);
  });

  test("invalid operation rolls back the whole input line", () => {
    const calc = new RpnCalculator();
    processLine(calc, "20");

    expect(() => processLine(calc, "1 0 /")).toThrow("invalid operation (divide by zero)");
    expectStack(calc, [ZERO, ZERO, ZERO, d(20)]);
  });

  test("public math errors preserve calculator state", () => {
    const calc = new RpnCalculator();
    calc.execute("7 8 9 fix 2 rad 42 sto A -1");
    const before = calc.state;
    expect(() => calc.execute("sqrt")).toThrow(RpnError);
    expect(calc.state).toEqual(before);
  });
});
