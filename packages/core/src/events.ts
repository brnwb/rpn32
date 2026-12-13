import type { BaseMode } from "./modes.js";
import type { NumberValue } from "./numeric.js";

export interface VariableOutput {
  readonly type: "variable";
  readonly name: string;
  readonly value: NumberValue;
}

export interface EmptyVariablesOutput {
  readonly type: "empty-variables";
}

export interface ShowOutput {
  readonly type: "show";
  readonly value: NumberValue;
  readonly baseMode: BaseMode;
}

export type OutputEvent = VariableOutput | EmptyVariablesOutput | ShowOutput;
