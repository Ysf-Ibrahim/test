import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../../config/env";
import { prisma } from "../../db/prisma";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { asyncHandler } from "../../utils/async-handler";
import { badRequest, HttpError } from "../../utils/http-error";

const router = Router();

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().transform((email) => email.toLowerCase()),
  password: z.string().min(8),
  role: z.enum(["inventor", "founder"]),
  universityId: z.string().min(1).optional(),
  department: z.string().min(1).optional(),
  affiliationType: z.enum(["student", "faculty", "staff", "external"]).optional()
});

const loginSchema = z.object({
  email: z.string().email().transform((email) => email.toLowerCase()),
  password: z.string().min(1)
});

function signToken(userId: string) {
  const options: jwt.SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"]
  };

  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    ...options
  });
}

function publicUser(user: {
  id: string;
  name: string;
  email: string;
  role: string;
  universityId?: string | null;
  department?: string | null;
  affiliationType?: string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    universityId: user.universityId,
    department: user.department,
    affiliationType: user.affiliationType
  };
}

router.post(
  "/register",
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (existing) {
      throw badRequest("A user with this email already exists");
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await prisma.user.create({
      data: {
        name: req.body.name,
        email: req.body.email,
        passwordHash,
        role: req.body.role,
        universityId: req.body.universityId,
        department: req.body.department,
        affiliationType: req.body.affiliationType
      }
    });

    res.status(201).json({
      token: signToken(user.id),
      user: publicUser(user)
    });
  })
);

router.post(
  "/login",
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { email: req.body.email } });
    if (!user) {
      throw new HttpError(401, "Invalid email or password");
    }

    const matches = await bcrypt.compare(req.body.password, user.passwordHash);
    if (!matches) {
      throw new HttpError(401, "Invalid email or password");
    }

    res.json({
      token: signToken(user.id),
      user: publicUser(user)
    });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id }
    });

    res.json({ user: publicUser(user) });
  })
);

export { router as authRouter };
