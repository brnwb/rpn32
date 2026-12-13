import { expect } from "vitest";
import { Decimal } from "../../src/vendor/decimal.js/decimal.mjs";
import {
  RpnCalculator as PublicRpnCalculator,
  formatNumber,
  type OutputEvent,
} from "../../src/index.js";

export const d = (value: string | number): Decimal => new Decimal(value);
export const ZERO = d(0);

export class RpnCalculator extends PublicRpnCalculator {
  outputs: readonly OutputEvent[] = [];
  get stack() {
    return this.state.stack;
  }
  get x() {
    return this.state.stack[3];
  }
  get y() {
    return this.state.stack[2];
  }
  get z() {
    return this.state.stack[1];
  }
  get t() {
    return this.state.stack[0];
  }
  get lastX() {
    return this.state.lastX;
  }
  get display() {
    return this.state.display;
  }
  get angleMode() {
    return this.state.angleMode;
  }
  get baseMode() {
    return this.state.baseMode;
  }
  get variables() {
    return this.state.variables;
  }
  get messages(): string[] {
    return this.outputs.map((output) =>
      output.type === "empty-variables"
        ? "no variables"
        : output.type === "show"
          ? formatNumber(output.value, undefined, output.baseMode)
          : `${output.name === "i" ? output.name : output.name.toUpperCase()}: ${output.value.toString()}`,
    );
  }
  takeMessages(): string[] {
    const messages = this.messages;
    this.outputs = [];
    return messages;
  }
}

export const processLine = (calc: RpnCalculator, expression: string): void => {
  calc.outputs = calc.execute(expression).outputs;
};

export const expectStack = (calc: RpnCalculator, expected: Decimal[]): void => {
  expect(calc.stack.map((value) => value.toString())).toEqual(
    expected.map((value) => value.toString()),
  );
};
