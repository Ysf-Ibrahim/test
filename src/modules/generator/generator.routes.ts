import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { createAuditEvent } from "../../services/audit.service";
import { renderDocx } from "../../services/docx.service";
import {
  deriveAssumptionsAndWarnings,
  validateAnswers
} from "../../services/questionnaire.service";
import {
  assertStatusTransition,
  canAccessRequest
} from "../../services/workflow.service";
import type { DocumentTemplate, Questionnaire, RequestStatus } from "../../types/domain";
import { asyncHandler } from "../../utils/async-handler";
import { badRequest, forbidden, notFound } from "../../utils/http-error";

const router = Router();

const idParamsSchema = z.object({
  requestId: z.string().uuid()
});

const startSchema = z.object({
  documentResourceId: z.string().uuid(),
  jurisdiction: z.string().min(1),
  purpose: z.string().min(1).max(500)
});

const answersSchema = z.object({
  answers: z.record(z.unknown())
});

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
}

async function findRequestForActor(requestId: string, actor: Express.UserContext) {
  const request = await prisma.generatorRequest.findUnique({
    where: { id: requestId },
    include: {
      user: true,
      documentResource: true,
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

router.post(
  "/start",
  requireAuth,
  requireRole("inventor", "founder"),
  validate({ body: startSchema }),
  asyncHandler(async (req, res) => {
    const documentResource = await prisma.documentResource.findUnique({
      where: { id: req.body.documentResourceId }
    });

    if (!documentResource || documentResource.status !== "active") {
      throw notFound("Document resource not found");
    }

    if (!documentResource.intendedRoles.includes(req.user!.role)) {
      throw forbidden("This document is not available for your role");
    }

    if (!documentResource.jurisdictions.includes(req.body.jurisdiction)) {
      throw badRequest("This document does not support the selected jurisdiction");
    }

    const generatorRequest = await prisma.generatorRequest.create({
      data: {
        userId: req.user!.id,
        documentResourceId: documentResource.id,
        jurisdiction: req.body.jurisdiction,
        purpose: req.body.purpose
      },
      include: {
        documentResource: true
      }
    });

    await createAuditEvent({
      requestId: generatorRequest.id,
      actorUserId: req.user!.id,
      action: "request_started",
      metadata: { documentResourceId: documentResource.id }
    });

    res.status(201).json({ request: generatorRequest });
  })
);

router.get(
  "/:requestId",
  requireAuth,
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const generatorRequest = await findRequestForActor(req.params.requestId, req.user!);

    res.json({
      request: generatorRequest,
      questionnaire: generatorRequest.documentResource.questionnaire
    });
  })
);

router.patch(
  "/:requestId/answers",
  requireAuth,
  requireRole("inventor", "founder"),
  validate({ params: idParamsSchema, body: answersSchema }),
  asyncHandler(async (req, res) => {
    const generatorRequest = await findRequestForActor(req.params.requestId, req.user!);

    if (["submitted_to_office", "approved_by_office", "archived"].includes(generatorRequest.status)) {
      throw badRequest("Answers cannot be edited after submission, approval, or archive");
    }

    const currentAnswers = asRecord(generatorRequest.answers);
    const mergedAnswers = {
      ...currentAnswers,
      ...req.body.answers
    };

    let nextStatus = generatorRequest.status as RequestStatus;
    if (generatorRequest.status === "draft_generated") {
      assertStatusTransition("draft_generated", "changes_requested");
      nextStatus = "changes_requested";
    }

    const updated = await prisma.generatorRequest.update({
      where: { id: generatorRequest.id },
      data: {
        answers: mergedAnswers,
        status: nextStatus
      },
      include: {
        documentResource: true,
        generatedDocuments: {
          orderBy: { version: "desc" }
        }
      }
    });

    await createAuditEvent({
      requestId: generatorRequest.id,
      actorUserId: req.user!.id,
      action: "answers_updated",
      metadata: { answerKeys: Object.keys(req.body.answers) }
    });

    res.json({ request: updated });
  })
);

router.post(
  "/:requestId/validate",
  requireAuth,
  requireRole("inventor", "founder"),
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const generatorRequest = await findRequestForActor(req.params.requestId, req.user!);
    const answers = asRecord(generatorRequest.answers);
    const questionnaire = generatorRequest.documentResource.questionnaire as unknown as Questionnaire;
    const validation = validateAnswers(questionnaire, answers);
    const derived = deriveAssumptionsAndWarnings({
      role: req.user!.role,
      jurisdiction: generatorRequest.jurisdiction,
      answers
    });

    const nextStatus =
      validation.isValid &&
      ["started", "answers_validated", "changes_requested"].includes(generatorRequest.status)
        ? "answers_validated"
        : generatorRequest.status;

    const updated = await prisma.generatorRequest.update({
      where: { id: generatorRequest.id },
      data: {
        status: nextStatus as RequestStatus,
        assumptions: derived.assumptions,
        warnings: derived.warnings
      }
    });

    await createAuditEvent({
      requestId: generatorRequest.id,
      actorUserId: req.user!.id,
      action: "answers_validated",
      metadata: { ...validation }
    });

    res.json({
      request: updated,
      validation,
      assumptions: derived.assumptions,
      warnings: derived.warnings
    });
  })
);

router.post(
  "/:requestId/generate",
  requireAuth,
  requireRole("inventor", "founder"),
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const generatorRequest = await findRequestForActor(req.params.requestId, req.user!);
    if (["submitted_to_office", "approved_by_office", "archived"].includes(generatorRequest.status)) {
      throw badRequest("Drafts cannot be generated after submission, approval, or archive");
    }

    const answers = asRecord(generatorRequest.answers);
    const questionnaire = generatorRequest.documentResource.questionnaire as unknown as Questionnaire;
    const validation = validateAnswers(questionnaire, answers);
    if (!validation.isValid) {
      throw badRequest("Cannot generate DOCX until required answers are valid", validation);
    }

    const derived = deriveAssumptionsAndWarnings({
      role: req.user!.role,
      jurisdiction: generatorRequest.jurisdiction,
      answers
    });

    assertStatusTransition(generatorRequest.status as RequestStatus, "draft_generated");
    const version = (generatorRequest.generatedDocuments[0]?.version ?? 0) + 1;
    const rendered = await renderDocx({
      requestId: generatorRequest.id,
      version,
      userName: generatorRequest.user.name,
      userRole: generatorRequest.user.role,
      jurisdiction: generatorRequest.jurisdiction,
      purpose: generatorRequest.purpose,
      answers,
      assumptions: derived.assumptions,
      warnings: derived.warnings,
      template: generatorRequest.documentResource.template as unknown as DocumentTemplate
    });

    const updated = await prisma.generatorRequest.update({
      where: { id: generatorRequest.id },
      data: {
        status: "draft_generated",
        assumptions: derived.assumptions,
        warnings: derived.warnings,
        generatedDocuments: {
          create: {
            version,
            fileName: rendered.fileName,
            storagePath: rendered.storagePath,
            byteSize: rendered.byteSize
          }
        }
      },
      include: {
        documentResource: true,
        generatedDocuments: {
          orderBy: { version: "desc" }
        }
      }
    });

    await createAuditEvent({
      requestId: generatorRequest.id,
      actorUserId: req.user!.id,
      action: "docx_generated",
      metadata: { version, fileName: rendered.fileName }
    });

    res.json({
      request: updated,
      generatedDocument: updated.generatedDocuments[0]
    });
  })
);

router.post(
  "/:requestId/submit",
  requireAuth,
  requireRole("inventor", "founder"),
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const generatorRequest = await findRequestForActor(req.params.requestId, req.user!);
    assertStatusTransition(generatorRequest.status as RequestStatus, "submitted_to_office");

    const updated = await prisma.generatorRequest.update({
      where: { id: generatorRequest.id },
      data: { status: "submitted_to_office" }
    });

    await createAuditEvent({
      requestId: generatorRequest.id,
      actorUserId: req.user!.id,
      action: "submitted_to_office"
    });

    res.json({ request: updated });
  })
);

export { router as generatorRouter };
