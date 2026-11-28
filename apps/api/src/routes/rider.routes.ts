import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "@nexlivo/db";
import { requireAuth, requireRole } from "../middleware/auth";
import { emitOrderEvent } from "../socket";

const router = Router();

router.use(requireAuth, requireRole("RIDER"));

// GET /api/v1/rider/dashboard
router.get("/dashboard", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await prisma.riderProfile.findUnique({
      where: { userId: req.user!.userId },
    });

    const orders = await prisma.order.findMany({
      where: { riderId: req.user!.userId, deletedAt: null },
      include: {
        store: { select: { name: true, address: true } },
        customer: { select: { name: true, phone: true } },
        items: true,
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ profile, orders });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/v1/rider/orders/:id/status
router.patch("/orders/:id/status", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { action, otp } = req.body as {
      action: "ACCEPT" | "REJECT" | "PICKUP" | "START_TRIP" | "DELIVER";
      otp?: string;
    };

    const order = await prisma.order.findFirst({
      where: { id: req.params.id, riderId: req.user!.userId, deletedAt: null },
    });

    if (!order) {
      res.status(404).json({ error: "Assigned order not found" });
      return;
    }

    if (action === "REJECT") {
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          riderId: null,
          status: order.orderType === "PARCEL" ? "PLACED" : "READY_FOR_PICKUP",
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: order.orderType === "PARCEL" ? "PLACED" : "READY_FOR_PICKUP",
              changedById: req.user!.userId,
              note: "Rider rejected delivery assignment",
            },
          },
        },
      });
      emitOrderEvent("order:updated", updated);
      res.json({ order: updated });
      return;
    }

    if (action === "ACCEPT") {
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "RIDER_ACCEPTED",
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: "RIDER_ACCEPTED",
              changedById: req.user!.userId,
              note: "Rider accepted delivery",
            },
          },
        },
      });
      emitOrderEvent("order:updated", updated);
      res.json({ order: updated });
      return;
    }

    if (action === "PICKUP") {
      if (order.orderType === "PARCEL" && order.pickupOtp && otp !== order.pickupOtp) {
        res.status(400).json({ error: "Invalid parcel pickup OTP" });
        return;
      }
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "PICKED_UP",
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: "PICKED_UP",
              changedById: req.user!.userId,
              note: "Rider picked up order",
            },
          },
        },
      });
      emitOrderEvent("order:updated", updated);
      res.json({ order: updated });
      return;
    }

    if (action === "START_TRIP") {
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          status: "ON_THE_WAY",
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: "ON_THE_WAY",
              changedById: req.user!.userId,
              note: "Rider is on the way to customer",
            },
          },
        },
      });
      emitOrderEvent("order:updated", updated);
      res.json({ order: updated });
      return;
    }

    if (action === "DELIVER") {
      if (order.orderType === "PARCEL" && order.deliveryOtp && otp !== order.deliveryOtp) {
        res.status(400).json({ error: "Invalid parcel delivery OTP" });
        return;
      }

      const updated = await prisma.$transaction(async (tx) => {
        const deliveredOrder = await tx.order.update({
          where: { id: order.id },
          data: {
            status: "DELIVERED",
            paymentStatus: order.paymentMethod === "COD" ? "PAID" : order.paymentStatus,
            statusHistory: {
              create: {
                fromStatus: order.status,
                toStatus: "DELIVERED",
                changedById: req.user!.userId,
                note:
                  order.paymentMethod === "COD"
                    ? "Delivered & COD cash collected by rider"
                    : "Delivered (pre-paid online)",
              },
            },
          },
        });

        if (order.paymentMethod === "COD") {
          await tx.riderProfile.updateMany({
            where: { userId: req.user!.userId },
            data: { cashInHandPoisha: { increment: order.totalPoisha } },
          });

          await tx.ledgerEntry.create({
            data: {
              orderId: order.id,
              userId: req.user!.userId,
              entryType: "RIDER_COD_COLLECTED",
              amountPoisha: order.totalPoisha,
              note: `COD collected for ${order.orderNumber}`,
            },
          });
        }

        return deliveredOrder;
      });

      emitOrderEvent("order:updated", updated);
      res.json({ order: updated });
      return;
    }

    res.status(400).json({ error: "Invalid rider action" });
  } catch (err) {
    next(err);
  }
});

export default router;
