import { Router, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@nexlivo/db";
import {
  RegisterSchema,
  LoginSchema,
  RequestOtpSchema,
  VerifyOtpSchema,
} from "@nexlivo/shared";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from "../utils/jwt";
import { requireAuth } from "../middleware/auth";

const router = Router();

// Note: Seeded demo users used sha256("123456"), new users use bcrypt
async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  if (storedHash.startsWith("$2")) {
    return bcrypt.compare(plain, storedHash);
  }
  const sha = crypto.createHash("sha256").update(plain).digest("hex");
  return sha === storedHash;
}

router.post("/register", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = RegisterSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { phone: data.phone } });
    if (existing) {
      res.status(409).json({ error: "Phone number already registered" });
      return;
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        phone: data.phone,
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
      },
      select: { id: true, phone: true, name: true, role: true },
    });

    const accessToken = signAccessToken({ userId: user.id, role: user.role });
    const refreshToken = signRefreshToken({ userId: user.id, role: user.role });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.status(201).json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = LoginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { phone: data.phone } });

    if (!user || !user.passwordHash || !(await verifyPassword(data.password, user.passwordHash))) {
      res.status(401).json({ error: "Invalid phone or password" });
      return;
    }

    if (!user.isActive || user.deletedAt) {
      res.status(403).json({ error: "Account is disabled" });
      return;
    }

    const accessToken = signAccessToken({ userId: user.id, role: user.role });
    const refreshToken = signRefreshToken({ userId: user.id, role: user.role });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.json({
      user: { id: user.id, phone: user.phone, name: user.name, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

// Dev/Sandbox Phone OTP Request
router.post("/otp/request", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { phone } = RequestOtpSchema.parse(req.body);
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    await prisma.otpCode.create({
      data: {
        phone,
        codeHash: hashToken(code),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    res.json({
      message: "OTP sent successfully",
      ...(process.env.NODE_ENV !== "production" && { devOtp: code }),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/otp/verify", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = VerifyOtpSchema.parse(req.body);
    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        phone: data.phone,
        codeHash: hashToken(data.code),
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      res.status(400).json({ error: "Invalid or expired OTP" });
      return;
    }

    await prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { used: true },
    });

    let user = await prisma.user.findUnique({ where: { phone: data.phone } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          phone: data.phone,
          name: data.name || "NEXLIVO User",
          role: "CUSTOMER",
        },
      });
    }

    const accessToken = signAccessToken({ userId: user.id, role: user.role });
    const refreshToken = signRefreshToken({ userId: user.id, role: user.role });

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    res.json({
      user: { id: user.id, phone: user.phone, name: user.name, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/refresh", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = req.body.refreshToken || req.cookies?.refreshToken;
    if (!token) {
      res.status(401).json({ error: "Refresh token required" });
      return;
    }

    const payload = verifyRefreshToken(token);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(token) },
    });

    if (!stored || stored.revoked || stored.expiresAt < new Date()) {
      res.status(401).json({ error: "Invalid or revoked refresh token" });
      return;
    }

    const accessToken = signAccessToken({ userId: payload.userId, role: payload.role });
    res.json({ accessToken });
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        phone: true,
        email: true,
        name: true,
        role: true,
        addresses: true,
        riderProfile: true,
      },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;