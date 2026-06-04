import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db/prisma";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { notFound } from "../../utils/http-error";

const router = Router();

const listQuerySchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  jurisdiction: z.string().optional()
});

const idParamsSchema = z.object({
  id: z.string().uuid()
});

router.get(
  "/",
  requireAuth,
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const query = req.query as z.infer<typeof listQuerySchema>;
    const isAdmin = req.user!.role === "innovation_center_admin";
    const documents = await prisma.documentResource.findMany({
      where: {
        status: "active",
        category: query.category,
        jurisdictions: query.jurisdiction ? { has: query.jurisdiction } : undefined,
        intendedRoles: isAdmin ? undefined : { has: req.user!.role },
        OR: query.q
          ? [
              { title: { contains: query.q, mode: "insensitive" } },
              { description: { contains: query.q, mode: "insensitive" } },
              { category: { contains: query.q, mode: "insensitive" } }
            ]
          : undefined
      },
      orderBy: { title: "asc" }
    });

    res.json({ documents });
  })
);

router.get(
  "/:id",
  requireAuth,
  validate({ params: idParamsSchema }),
  asyncHandler(async (req, res) => {
    const document = await prisma.documentResource.findUnique({
      where: { id: req.params.id }
    });

    if (!document || document.status !== "active") {
      throw notFound("Document resource not found");
    }

    const isAdmin = req.user!.role === "innovation_center_admin";
    if (!isAdmin && !document.intendedRoles.includes(req.user!.role)) {
      throw notFound("Document resource not found");
    }

    res.json({ document });
  })
);

export { router as documentsRouter };
