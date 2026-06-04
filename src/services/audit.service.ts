import type { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma";

interface AuditInput {
  requestId?: string;
  actorUserId?: string;
  action: string;
  metadata?: Prisma.InputJsonValue;
}

export async function createAuditEvent(input: AuditInput) {
  await prisma.auditEvent.create({
    data: {
      requestId: input.requestId,
      actorUserId: input.actorUserId,
      action: input.action,
      metadata: input.metadata ?? {}
    }
  });
}
