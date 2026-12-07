import { prisma } from "../../lib/prisma";
export async function getHistory(junctionId: string, filters: { eventType?: string; direction?: string; mode?: string; limit?: string }) {
  return prisma.auditLog.findMany({ where:{ junctionId, ...(filters.eventType ? {eventType:filters.eventType} : {}), ...(filters.direction ? {direction:filters.direction} : {}), ...(filters.mode ? {mode:filters.mode} : {}) }, orderBy:{createdAt:"desc"}, take:Math.min(Number(filters.limit) || 100, 500) });
}
