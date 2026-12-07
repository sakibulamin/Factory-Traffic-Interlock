import type { Direction, VehicleType } from "./types";
import { VEHICLE_PRIORITY } from "./types";

export interface QueueCandidate { direction: Direction; vehicleType: VehicleType; count: number; lastArrivalAt: Date | null; lastServedAt: Date | null }

// Score = queue count*10 + highest vehicle priority + wait minutes*2 + starvation bonus.
// A direction waiting 2 minutes receives a 40 point starvation bonus.
export function scoreCandidate(queue: QueueCandidate, now = new Date()): number {
  if (queue.count <= 0) return 0;
  const waitMinutes = queue.lastArrivalAt ? Math.max(0, (now.getTime() - queue.lastArrivalAt.getTime()) / 60000) : 0;
  const starvationStart = queue.lastServedAt ?? queue.lastArrivalAt;
  const starvationBonus = starvationStart ? Math.max(0, (now.getTime() - starvationStart.getTime() - 120000) / 60000) * 20 : 0;
  return queue.count * 10 + VEHICLE_PRIORITY[queue.vehicleType] + waitMinutes * 2 + starvationBonus;
}

export function chooseDirection(queues: QueueCandidate[], now = new Date()): Direction | null {
  const scores = new Map<Direction, number>();
  for (const queue of queues) scores.set(queue.direction, Math.max(scores.get(queue.direction) ?? 0, scoreCandidate(queue, now)));
  return [...scores.entries()].sort((a,b) => b[1] - a[1])[0]?.[0] ?? null;
}
