import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "@nexlivo/db";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/overview", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [orders, riders, stores, auditLogs, feeRules] = await Promise.all([
      prisma.order.findMany({
        where: { deletedAt: null },
        include: {
          store: { select: { name: true } },
          customer: { select: { name: true, phone: true } },
          rider: { select: { id: true, name: true, phone: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findMany({
        where: { role: "RIDER", deletedAt: null },
        include: { riderProfile: true },
      }),
      prisma.store.findMany({
        where: { deletedAt: null },
        include: { owner: { select: { name: true, phone: true } }, zone: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.findMany({
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.feeRule.findMany({
        include: { zone: { select: { name: true } } },
      }),
    ]);

    const deliveredOrders = orders.filter((o) => o.status === "DELIVERED");
    const totalGmvPoisha = deliveredOrders.reduce((s, o) => s + o.totalPoisha, 0);
    const totalCommissionPoisha = deliveredOrders.reduce((s, o) => s + o.commissionPoisha, 0);
    const totalRiderCashPoisha = riders.reduce(
      (s, r) => s + (r.riderProfile?.cashInHandPoisha || 0),
      0
    );

    res.json({
      stats: {
        totalOrders: orders.length,
        deliveredCount: deliveredOrders.length,
        totalGmvPoisha,
        totalCommissionPoisha,
        totalRiderCashPoisha,
      },
      orders,
      riders,
      stores,
      feeRules,
      auditLogs,
    });
  } catch (err) {
    next(err);
  }
});

// Manual Rider Assignment + Audit Log
router.post("/orders/:id/assign-rider", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { riderId } = req.body as { riderId: string };
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const rider = await prisma.user.findFirst({
      where: { id: riderId, role: "RIDER", isActive: true },
    });
    if (!rider) {
      res.status(404).json({ error: "Valid rider not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextStatus =
        order.orderType === "PARCEL" && order.status === "REQUESTED"
          ? "RIDER_ASSIGNED"
          : order.status;

      const ord = await tx.order.update({
        where: { id: order.id },
        data: {
          riderId: rider.id,
          deliveryStatus: "OFFERED",
          status: nextStatus,
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: nextStatus,
              changedBy: req.user!.userId,
              note: `Admin assigned rider ${rider.name}`,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.userId,
          action: "ASSIGN_RIDER",
          entityType: "Order",
          entityId: order.id,
          metaJson: JSON.stringify({ orderNumber: order.orderNumber, riderName: rider.name }),
        },
      });

      return ord;
    });

    res.json({ order: updated });
  } catch (err) {
    next(err);
  }
});

// Toggle Store Approval + Audit Log
router.patch("/stores/:id/approve", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const store = await prisma.store.findUnique({ where: { id: req.params.id } });
    if (!store) {
      res.status(404).json({ error: "Store not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const s = await tx.store.update({
        where: { id: store.id },
        data: { isApproved: !store.isApproved },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.userId,
          action: s.isApproved ? "APPROVE_STORE" : "SUSPEND_STORE",
          entityType: "Store",
          entityId: store.id,
          metaJson: JSON.stringify({ storeName: store.name }),
        },
      });

      return s;
    });

    res.json({ store: updated });
  } catch (err) {
    next(err);
  }
});

// Toggle Rider Verification + Audit Log
router.patch("/riders/:userId/verify", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await prisma.riderProfile.findUnique({
      where: { userId: req.params.userId },
    });
    if (!profile) {
      res.status(404).json({ error: "Rider profile not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.riderProfile.update({
        where: { id: profile.id },
        data: { isVerified: !profile.isVerified },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.userId,
          action: p.isVerified ? "VERIFY_RIDER" : "UNVERIFY_RIDER",
          entityType: "RiderProfile",
          entityId: profile.id,
          metaJson: JSON.stringify({ userId: req.params.userId }),
        },
      });

      return p;
    });

    res.json({ profile: updated });
  } catch (err) {
    next(err);
  }
});

// Settle Rider COD Cash-in-Hand + Ledger + AuditLog
router.post("/riders/:userId/settle-cod", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await prisma.riderProfile.findUnique({
      where: { userId: req.params.userId },
      include: { user: { select: { name: true } } },
    });

    if (!profile || profile.cashInHandPoisha <= 0) {
      res.status(400).json({ error: "No pending COD cash to settle for this rider" });
      return;
    }

    const settledAmount = profile.cashInHandPoisha;

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.riderProfile.update({
        where: { id: profile.id },
        data: { cashInHandPoisha: 0 },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: req.params.userId,
          entryType: "RIDER_COD_SETTLED",
          amountPoisha: -settledAmount,
          note: `Admin settled ${settledAmount} poisha COD cash from ${profile.user.name}`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.userId,
          action: "SETTLE_RIDER_COD",
          entityType: "RiderProfile",
          entityId: profile.id,
          metaJson: JSON.stringify({ riderName: profile.user.name, settledAmountPoisha: settledAmount }),
        },
      });

      return p;
    });

    res.json({ profile: updated, settledAmountPoisha: settledAmount });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/admin/orders/:id/auto-dispatch (Smart Free-Rider Assignment)
router.post("/orders/:id/auto-dispatch", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const order = await prisma.order.findFirst({
      where: { id: req.params.id, deletedAt: null },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const riders = await prisma.user.findMany({
      where: {
        role: "RIDER",
        isActive: true,
        riderProfile: { isVerified: true },
      },
      include: {
        riderProfile: true,
        riderDeliveries: {
          where: {
            status: { in: ["RIDER_ASSIGNED", "RIDER_ACCEPTED", "PICKED_UP", "ON_THE_WAY"] },
          },
          select: { id: true },
        },
      },
    });

    if (riders.length === 0) {
      res.status(400).json({ error: "No verified active riders available" });
      return;
    }

    // Pick verified rider with fewest active deliveries
    riders.sort((a, b) => a.riderDeliveries.length - b.riderDeliveries.length);
    const chosen = riders[0];

    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.order.update({
        where: { id: order.id },
        data: {
          riderId: chosen.id,
          status: "RIDER_ASSIGNED",
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: "RIDER_ASSIGNED",
              changedById: req.user!.userId,
              note: `Auto-dispatched to rider ${chosen.name} (active load: ${chosen.riderDeliveries.length})`,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.userId,
          action: "AUTO_DISPATCH_RIDER",
          entityType: "Order",
          entityId: order.id,
          metaJson: JSON.stringify({ riderId: chosen.id, riderName: chosen.name }),
        },
      });

      return o;
    });

    emitOrderEvent("order:updated", updated);
    res.json({ order: updated, assignedRider: { id: chosen.id, name: chosen.name } });
  } catch (err) {
    next(err);
  }
});

export default router;

