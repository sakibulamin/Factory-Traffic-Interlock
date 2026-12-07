import { PrismaClient } from "@prisma/client";

// Keep one Prisma connection for the whole application.
export const prisma = new PrismaClient();
