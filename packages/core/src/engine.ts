import { CalculatorMachine } from "./machine.js";
import { processLine } from "./commands.js";
import { Decimal, type NumberValue } from "./numeric.js";
import type { AngleMode, BaseMode, DisplaySettings } from "./modes.js";
import type { OutputEvent } from "./events.js";

export interface CalculatorState {
  readonly stack: readonly [NumberValue, NumberValue, NumberValue, NumberValue];
  readonly lastX: NumberValue;
  readonly display: Readonly<{
    mode: DisplaySettings["mode"];
    digits: number;
    fraction: Readonly<{ enabled: boolean; maxDenominator: number }>;
  }>;
  readonly angleMode: AngleMode;
  readonly baseMode: BaseMode;
  readonly variables: ReadonlyMap<string, NumberValue>;
}

export interface ExecutionResult {
  readonly outputs: readonly OutputEvent[];
  readonly state: CalculatorState;
}

export class RpnCalculator {
  readonly #machine = new CalculatorMachine();

  get state(): CalculatorState {
    return this.#snapshot(createNumberCloner());
  }

  #snapshot(cloneNumber: (value: NumberValue) => NumberValue): CalculatorState {
    const machine = this.#machine;
    return {
      stack: machine.stack.map(cloneNumber) as [NumberValue, NumberValue, NumberValue, NumberValue],
      lastX: cloneNumber(machine.lastX),
      display: {
        mode: machine.display.mode,
        digits: machine.display.digits,
        fraction: { ...machine.display.fraction },
      },
      angleMode: machine.angleMode,
      baseMode: machine.baseMode,
      variables: new Map(
        [...machine.variables].map(([name, value]) => [name, cloneNumber(value)] as const),
      ),
    };
  }

  execute(expression: string): ExecutionResult {
    const snapshot = this.#machine.takeSnapshot();
    this.#machine.outputs = [];
    try {
      processLine(this.#machine, expression);
      const cloneNumber = createNumberCloner();
      const outputs = this.#machine.outputs.map((output): OutputEvent => {
        if (output.type === "empty-variables") return { type: output.type };
        return { ...output, value: cloneNumber(output.value) };
      });
      this.#machine.outputs = [];
      return { outputs, state: this.#snapshot(cloneNumber) };
    } catch (error) {
      this.#machine.restoreSnapshot(snapshot);
      throw error;
    }
  }
}

function createNumberCloner() {
  // Each snapshot gets its own mutable Decimal configuration.
  const SnapshotDecimal = Decimal.clone();
  return (value: NumberValue): NumberValue => {
    const copy = new SnapshotDecimal(value);
    // decimal.js makes constructor enumerable. Keep it out of snapshot comparisons.
    return Object.defineProperty(copy, "constructor", { enumerable: false });
  };
}
