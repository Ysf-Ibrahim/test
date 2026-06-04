import { readFile } from "node:fs/promises";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createAuditEvent } from "../../services/audit.service";
import { assertStatusTransition, canAccessRequest } from "../../services/workflow.service";
import type { RequestStatus } from "../../types/domain";
import { asyncHandler } from "../../utils/async-handler";
import { notFound, forbidden } from "../../utils/http-error";

const router = Router();

const idParamsSchema = z.object({
  requestId: z.string().uuid()
});

async function findRequestForActor(requestId: string, actor: Express.UserContext) {
  const request = await prisma.generatorRequest.findUnique({
    where: { id: requestId },
    include: {
      generatedDocuments: {
        orderBy: { version: "desc" }
      }
    }
  });

  if (!request) {
    throw notFound("Generator request not found");
  }

  if (!canAccessRequest(actor, request)) {
    throw forbidden("You cannot access this generator request");
  }

  return request;
}

router.get(
  "/:requestId/download/docx",
  requireAuth,
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const request = await findRequestForActor(req.params.requestId, req.user!);
    const generatedDocument = request.generatedDocuments[0];

    if (!generatedDocument) {
      throw notFound("Generated DOCX not found");
    }

    const file = await readFile(generatedDocument.storagePath);

    await createAuditEvent({
      requestId: request.id,
      actorUserId: req.user!.id,
      action: "docx_downloaded",
      metadata: {
        generatedDocumentId: generatedDocument.id,
        version: generatedDocument.version
      }
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${generatedDocument.fileName}"`);
    res.send(file);
  })
);

router.post(
  "/:requestId/archive",
  requireAuth,
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const request = await findRequestForActor(req.params.requestId, req.user!);
    assertStatusTransition(request.status as RequestStatus, "archived");

    const updated = await prisma.generatorRequest.update({
      where: { id: request.id },
      data: { status: "archived" }
    });

    await createAuditEvent({
      requestId: request.id,
      actorUserId: req.user!.id,
      action: "request_archived"
    });

    res.json({ request: updated });
  })
);

export { router as requestsRouter };
