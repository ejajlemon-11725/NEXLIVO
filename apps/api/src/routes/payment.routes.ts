import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "@nexlivo/db";
import { requireAuth } from "../middleware/auth";
import { emitOrderEvent } from "../socket";

const router = Router();

// Initialize sandbox payment session for an order
router.post("/init", requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orderId } = req.body as { orderId: string };
    const order = await prisma.order.findFirst({
      where: { id: orderId, customerId: req.user!.userId, deletedAt: null },
      include: { store: { select: { name: true } } },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const sessionRef = `SBX-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    res.json({
      sessionRef,
      gatewayUrl: `/checkout/sandbox?orderId=${order.id}&session=${sessionRef}`,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        totalPoisha: order.totalPoisha,
        paymentStatus: order.paymentStatus,
        storeName: order.store?.name || "NEXLIVO Parcel",
      },
    });
  } catch (err) {
    next(err);
  }
});

// Sandbox webhook callback (simulates SSLCommerz / bKash IPN verification)
router.post("/webhook", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { orderId, outcome, channel } = req.body as {
      orderId: string;
      outcome: "SUCCESS" | "FAILED";
      channel?: string;
    };

    const order = await prisma.order.findFirst({
      where: { id: orderId, deletedAt: null },
      include: { items: true },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    if (order.paymentStatus === "PAID") {
      res.json({ order, deduplicated: true });
      return;
    }

    if (outcome === "FAILED") {
      const cancelled = await prisma.$transaction(async (tx) => {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stockQty: { increment: item.quantity } },
          });
        }
        return tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED",
            paymentStatus: "FAILED",
            cancelReason: "Online sandbox payment failed",
            statusHistory: {
              create: {
                fromStatus: order.status,
                toStatus: "CANCELLED",
                note: `Online payment failed via ${channel || "Sandbox"}`,
              },
            },
          },
        });
      });

      emitOrderEvent("order:updated", cancelled);
      res.json({ order: cancelled });
      return;
    }

    const paidOrder = await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.create({
        data: {
          orderId: order.id,
          userId: order.customerId,
          entryType: "ONLINE_PAYMENT_RECEIVED",
          amountPoisha: order.totalPoisha,
          note: `Paid via ${channel || "SSLCommerz Sandbox"} for ${order.orderNumber}`,
        },
      });

      return tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: order.status,
              note: `Online payment confirmed (${channel || "Sandbox"})`,
            },
          },
        },
      });
    });

    emitOrderEvent("order:updated", paidOrder);
    res.json({ order: paidOrder });
  } catch (err) {
    next(err);
  }
});

export default router;
