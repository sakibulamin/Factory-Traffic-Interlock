import type { SignalState } from "../domain/types";

export type ControllerResult = "ACK" | "NACK" | "OFFLINE" | "DELAYED_ACK";
let nextResult: ControllerResult = "ACK";
let delayMs = 1500;

// Tests can set the next simulated PLC response through POST /api/controller/ack.
export function configureNextControllerResponse(result: ControllerResult, delay = 1500): void { nextResult = result; delayMs = delay; }
export async function sendSignalCommand(_junctionId: string, _state: SignalState): Promise<{ status: ControllerResult }> {
  const result = nextResult;
  const delay = delayMs;
  nextResult = "ACK";
  if (result === "DELAYED_ACK") await new Promise(resolve => setTimeout(resolve, delay));
  return { status: result };
}
