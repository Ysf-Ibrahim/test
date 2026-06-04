import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createAuditEvent } from "../../services/audit.service";
import { assertStatusTransition } from "../../services/workflow.service";
import { requestStatuses } from "../../types/domain";
import type { RequestStatus } from "../../types/domain";
import { asyncHandler } from "../../utils/async-handler";
import { notFound } from "../../utils/http-error";

const router = Router();

const adminOnly = [requireAuth, requireRole("innovation_center_admin")];

const idParamsSchema = z.object({
  requestId: z.string().uuid()
});

const documentIdParamsSchema = z.object({
  id: z.string().uuid()
});

const listRequestsQuerySchema = z.object({
  status: z.enum(requestStatuses).optional(),
  userId: z.string().uuid().optional(),
  documentResourceId: z.string().uuid().optional()
});

const statusUpdateSchema = z.object({
  status: z.enum(requestStatuses)
});

const documentResourceSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  category: z.string().min(1),
  type: z.string().min(1).default("generator"),
  jurisdictions: z.array(z.string().min(1)).min(1),
  intendedRoles: z.array(z.enum(["inventor", "founder"])).min(1),
  description: z.string().min(1),
  limitations: z.string().optional(),
  status: z.string().min(1).default("active"),
  version: z.string().min(1).default("1.0.0"),
  questionnaire: z.record(z.unknown()),
  template: z.record(z.unknown())
});

const documentResourcePatchSchema = documentResourceSchema.partial();

router.get(
  "/requests",
  ...adminOnly,
  validate({ query: listRequestsQuerySchema }),
  asyncHandler(async (req, res) => {
    const requests = await prisma.generatorRequest.findMany({
      where: {
        status: req.query.status as RequestStatus | undefined,
        userId: req.query.userId as string | undefined,
        documentResourceId: req.query.documentResourceId as string | undefined
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            department: true,
            affiliationType: true
          }
        },
        documentResource: true,
        generatedDocuments: {
          orderBy: { version: "desc" },
          take: 1
        }
      },
      orderBy: { updatedAt: "desc" }
    });

    res.json({ requests });
  })
);

router.get(
  "/requests/:requestId",
  ...adminOnly,
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const request = await prisma.generatorRequest.findUnique({
      where: { id: req.params.requestId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            universityId: true,
            department: true,
            affiliationType: true
          }
        },
        documentResource: true,
        generatedDocuments: {
          orderBy: { version: "desc" }
        },
        auditEvents: {
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!request) {
      throw notFound("Generator request not found");
    }

    res.json({ request });
  })
);

router.patch(
  "/requests/:requestId/status",
  ...adminOnly,
  validate({ params: idParamsSchema, body: statusUpdateSchema }),
  asyncHandler(async (req, res) => {
    const request = await prisma.generatorRequest.findUnique({
      where: { id: req.params.requestId }
    });

    if (!request) {
      throw notFound("Generator request not found");
    }

    assertStatusTransition(request.status as RequestStatus, req.body.status);

    const updated = await prisma.generatorRequest.update({
      where: { id: request.id },
      data: { status: req.body.status }
    });

    await createAuditEvent({
      requestId: request.id,
      actorUserId: req.user!.id,
      action: "admin_status_updated",
      metadata: {
        from: request.status,
        to: req.body.status
      }
    });

    res.json({ request: updated });
  })
);

router.post(
  "/documents",
  ...adminOnly,
  validate({ body: documentResourceSchema }),
  asyncHandler(async (req, res) => {
    const document = await prisma.documentResource.create({
      data: req.body
    });

    res.status(201).json({ document });
  })
);

router.patch(
  "/documents/:id",
  ...adminOnly,
  validate({ params: documentIdParamsSchema, body: documentResourcePatchSchema }),
  asyncHandler(async (req, res) => {
    const document = await prisma.documentResource.update({
      where: { id: req.params.id },
      data: req.body
    });

    res.json({ document });
  })
);

export { router as adminRouter };
