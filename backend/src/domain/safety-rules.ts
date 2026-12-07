import type { Direction, SignalState } from "./types";

// Opposing directions share a phase. The two phases are mutually exclusive.
export function phaseForDirection(direction: Direction): Exclude<SignalState, "YELLOW" | "ALL_RED"> {
  return direction === "NORTH" || direction === "SOUTH" ? "NORTH_SOUTH_GREEN" : "EAST_WEST_GREEN";
}

export function assertSafeSignal(state: SignalState): void {
  if (!["NORTH_SOUTH_GREEN", "EAST_WEST_GREEN", "YELLOW", "ALL_RED"].includes(state)) {
    throw new Error("Invalid signal state");
  }
}

// A phase change must pass through YELLOW and ALL_RED; callers cannot skip either step.
export function getRequiredTransition(current: SignalState, target: SignalState): SignalState[] {
  assertSafeSignal(target);
  if (current === target) return [];
  if (current === "ALL_RED") return [target];
  if (current === "YELLOW") return target === "ALL_RED" ? ["ALL_RED"] : ["ALL_RED", target];
  return ["YELLOW", "ALL_RED", ...(target === "ALL_RED" ? [] : [target])];
}
