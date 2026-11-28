import { Router, Request, Response, NextFunction } from "express";
import { prisma, OrderStatus } from "@nexlivo/db";
import {
  CreateAddressSchema,
  CreateFoodGroceryOrderSchema,
  CreateParcelOrderSchema,
  UpdateOrderStatusSchema,
  FOOD_GROCERY_TRANSITIONS,
  PARCEL_TRANSITIONS,
  calculateParcelFeePoisha,
  UserRole,
} from "@nexlivo/shared";
import { requireAuth, requireRole } from "../middleware/auth";
import { emitOrderEvent } from "../socket";

const router = Router();
router.use(requireAuth);

router.get("/addresses", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const addresses = await prisma.address.findMany({
      where: { userId: req.user!.userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    res.json({ addresses });
  } catch (err) {
    next(err);
  }
});

router.post("/addresses", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = CreateAddressSchema.parse(req.body);
    const address = await prisma.address.create({
      data: { ...data, userId: req.user!.userId },
    });
    res.status(201).json({ address });
  } catch (err) {
    next(err);
  }
});

// Create Food/Grocery Order
router.post(
  "/",
  requireRole("CUSTOMER", "ADMIN"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = CreateFoodGroceryOrderSchema.parse(req.body);

      if (data.idempotencyKey) {
        const existingOrder = await prisma.order.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
          include: { items: true, store: true },
        });
        if (existingOrder) {
          res.status(200).json({ order: existingOrder, deduplicated: true });
          return;
        }
      }

      const store = await prisma.store.findFirst({
        where: { id: data.storeId, isApproved: true, deletedAt: null },
        include: { zone: { include: { feeRules: true } } },
      });

      if (!store) {
        res.status(404).json({ error: "Store not found or not approved" });
        return;
      }
      if (!store.isOpen) {
        res.status(400).json({ error: "Store is currently closed" });
        return;
      }

      const productIds = [...new Set(data.items.map((i) => i.productId))];
      const dbProducts = await prisma.product.findMany({
        where: { id: { in: productIds }, storeId: store.id, deletedAt: null },
        include: { optionGroups: { include: { options: true } } },
      });

      if (dbProducts.length !== productIds.length) {
        res.status(400).json({ error: "One or more items do not belong to this store" });
        return;
      }

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));
      let subtotalPoisha = 0;

      const preparedItems = data.items.map((item) => {
        const product = productMap.get(item.productId)!;
        if (!product.isAvailable) {
          throw Object.assign(new Error(`Item "${product.name}" is currently unavailable`), { status: 400 });
        }

        const allOptions = product.optionGroups.flatMap((g) => g.options);
        const chosenOptions = allOptions.filter((o) => item.selectedOptionIds.includes(o.id));
        const optionsExtraPoisha = chosenOptions.reduce((sum, o) => sum + o.extraPricePoisha, 0);

        const unitPriceSnapshot = product.pricePoisha + optionsExtraPoisha;
        subtotalPoisha += unitPriceSnapshot * item.quantity;

        return {
          productId: product.id,
          nameSnapshot: product.name,
          pricePoishaSnapshot: unitPriceSnapshot,
          quantity: item.quantity,
          selectedOptionsJson: chosenOptions.length
            ? JSON.stringify(chosenOptions.map((o) => ({ id: o.id, name: o.name, extraPricePoisha: o.extraPricePoisha })))
            : null,
          substitutionNote: item.substitutionNote || null,
        };
      });

      if (subtotalPoisha < store.minOrderPoisha) {
        res.status(400).json({
          error: `Minimum order for ${store.name} is ৳${(store.minOrderPoisha / 100).toFixed(0)}`,
        });
        return;
      }

      const feeRule = store.zone.feeRules.find((f) => f.orderType === store.storeType);
      const deliveryFeePoisha = feeRule?.baseFeePoisha ?? 4000;
      const commissionBps = feeRule?.commissionBps ?? 1500;
      const commissionPoisha = Math.round((subtotalPoisha * commissionBps) / 10000);
      let discountPoisha = 0;
      let appliedPromoNote = "";
      if (data.promoCode) {
        const normalizedCode = data.promoCode.trim().toUpperCase();
        const promo = PROMO_CODES[normalizedCode];
        if (promo && subtotalPoisha >= promo.minSubtotalPoisha) {
          discountPoisha = promo.discountPoisha;
          appliedPromoNote = ` | Promo ${normalizedCode} (-BDT ${discountPoisha / 100})`;
        }
      }
      const totalPoisha = Math.max(0, subtotalPoisha + deliveryFeePoisha - discountPoisha);
      const orderNumber = `NX-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      const createdOrder = await prisma.$transaction(async (tx) => {
        const qtyNeeded = new Map<string, number>();
        for (const item of data.items) {
          qtyNeeded.set(item.productId, (qtyNeeded.get(item.productId) || 0) + item.quantity);
        }

        for (const [prodId, needed] of qtyNeeded.entries()) {
          const updated = await tx.product.updateMany({
            where: { id: prodId, stockQty: { gte: needed } },
            data: { stockQty: { decrement: needed } },
          });
          if (updated.count === 0) {
            const p = productMap.get(prodId)!;
            throw Object.assign(new Error(`Insufficient stock for "${p.name}"`), { status: 400 });
          }
        }

        return tx.order.create({
          data: {
            orderNumber,
            orderType: store.storeType,
            status: "PENDING",
            customerId: req.user!.userId,
            storeId: store.id,
            zoneId: store.zoneId,
            idempotencyKey: data.idempotencyKey,
            subtotalPoisha,
            deliveryFeePoisha,
            commissionPoisha,
            totalPoisha,
            paymentMethod: data.paymentMethod,
            paymentStatus: "UNPAID",
            pickupAddress: store.address,
            deliveryAddress: data.deliveryAddress,
            items: { create: preparedItems },
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: "PENDING",
                changedBy: req.user!.userId,
                note: `Order placed by customer (${data.paymentMethod})${appliedPromoNote}`,
              },
            },
          },
          include: {
            items: true,
            store: { select: { id: true, name: true, address: true } },
            statusHistory: { orderBy: { createdAt: "asc" } },
          },
        });
      });

      emitOrderEvent("order:new", createdOrder);
      res.status(201).json({ order: createdOrder });
    } catch (err) {
      next(err);
    }
  }
);

// Create Point-to-Point Parcel Order (storeId is null, includes Pickup & Delivery OTP)
router.post(
  "/parcel",
  requireRole("CUSTOMER", "ADMIN"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = CreateParcelOrderSchema.parse(req.body);

      if (data.idempotencyKey) {
        const existing = await prisma.order.findUnique({
          where: { idempotencyKey: data.idempotencyKey },
        });
        if (existing) {
          res.status(200).json({ order: existing, deduplicated: true });
          return;
        }
      }

      const defaultZone = await prisma.serviceZone.findFirst({
        where: { isActive: true },
        include: { feeRules: true },
      });

      const parcelRule = defaultZone?.feeRules.find((r) => r.orderType === "PARCEL");
      const deliveryFeePoisha = calculateParcelFeePoisha({
        distanceKm: data.distanceKm,
        weightKg: data.parcelWeightKg,
        parcelSize: data.parcelSize,
        baseFeePoisha: parcelRule?.baseFeePoisha,
        perKmFeePoisha: parcelRule?.perKmFeePoisha,
        perKgFeePoisha: parcelRule?.perKgFeePoisha,
      });

      const commissionBps = parcelRule?.commissionBps ?? 2000;
      const commissionPoisha = Math.round((deliveryFeePoisha * commissionBps) / 10000);
      const orderNumber = `PCL-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
      const pickupOtp = Math.floor(1000 + Math.random() * 9000).toString();
      const deliveryOtp = Math.floor(1000 + Math.random() * 9000).toString();

      const parcelOrder = await prisma.order.create({
        data: {
          orderNumber,
          orderType: "PARCEL",
          status: "REQUESTED",
          customerId: req.user!.userId,
          storeId: null,
          zoneId: defaultZone?.id || null,
          idempotencyKey: data.idempotencyKey,
          subtotalPoisha: 0,
          deliveryFeePoisha,
          commissionPoisha,
          totalPoisha: deliveryFeePoisha,
          paymentMethod: "COD",
          paymentStatus: "UNPAID",
          pickupAddress: data.pickupAddress,
          deliveryAddress: data.deliveryAddress,
          parcelWeightKg: data.parcelWeightKg,
          parcelSize: data.parcelSize,
          parcelDescription: data.parcelDescription,
          pickupOtp,
          deliveryOtp,
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "REQUESTED",
              changedBy: req.user!.userId,
              note: `Parcel booked (${data.parcelSize}, ${data.parcelWeightKg}kg, ${data.distanceKm}km)`,
            },
          },
        },
        include: { statusHistory: true },
      });

      emitOrderEvent("order:new", parcelOrder);
      res.status(201).json({ order: parcelOrder });
    } catch (err) {
      next(err);
    }
  }
);

// Customer's orders
router.get("/my", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orders = await prisma.order.findMany({
      where: { customerId: req.user!.userId, deletedAt: null },
      include: {
        store: { select: { id: true, name: true } },
        rider: { select: { id: true, name: true, phone: true } },
        items: true,
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

// Seller's incoming store orders
router.get(
  "/store-orders",
  requireRole("SELLER"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const store = await prisma.store.findFirst({
        where: { ownerId: req.user!.userId, deletedAt: null },
      });
      if (!store) {
        res.status(404).json({ error: "Store not found" });
        return;
      }

      const orders = await prisma.order.findMany({
        where: { storeId: store.id, deletedAt: null },
        include: {
          customer: { select: { name: true, phone: true } },
          rider: { select: { name: true, phone: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      });
      res.json({ orders });
    } catch (err) {
      next(err);
    }
  }
);

// State-machine guarded status transition
router.patch("/:id/status", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { status: nextStatus, note, deliveryOtp } = UpdateOrderStatusSchema.parse(req.body);
    const userId = req.user!.userId;
    const userRole = req.user!.role as UserRole;

    const order = await prisma.order.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { store: true, items: true },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    if (userRole === "CUSTOMER" && order.customerId !== userId) {
      res.status(403).json({ error: "Forbidden: not your order" });
      return;
    }
    if (userRole === "SELLER" && order.store?.ownerId !== userId) {
      res.status(403).json({ error: "Forbidden: not your store order" });
      return;
    }
    if (userRole === "RIDER" && order.riderId !== userId) {
      res.status(403).json({ error: "Forbidden: order not assigned to you" });
      return;
    }

    const machine =
      order.orderType === "PARCEL" ? PARCEL_TRANSITIONS : FOOD_GROCERY_TRANSITIONS;
    const rule = machine[order.status];

    if (!rule || !rule.next.includes(nextStatus)) {
      res.status(400).json({
        error: `Invalid transition from ${order.status} to ${nextStatus}`,
      });
      return;
    }

    if (!rule.allowedRoles.includes(userRole)) {
      res.status(403).json({
        error: `Role ${userRole} cannot move order from ${order.status} to ${nextStatus}`,
      });
      return;
    }

    if (userRole === "CUSTOMER" && nextStatus === "CANCELLED" && !["PENDING", "REQUESTED"].includes(order.status)) {
      res.status(400).json({ error: "You can only cancel before confirmation/assignment" });
      return;
    }

    // Parcel Delivery OTP check
    if (order.orderType === "PARCEL" && nextStatus === "DELIVERED" && order.deliveryOtp) {
      if (deliveryOtp !== order.deliveryOtp) {
        res.status(400).json({ error: "Invalid Delivery OTP! Ask receiver for the 4-digit OTP." });
        return;
      }
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      if (nextStatus === "CANCELLED" && order.items.length > 0) {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stockQty: { increment: item.quantity } },
          });
        }
      }

      if (nextStatus === "DELIVERED" && order.paymentMethod === "COD" && order.riderId) {
        await tx.riderProfile.updateMany({
          where: { userId: order.riderId },
          data: { cashInHandPoisha: { increment: order.totalPoisha } },
        });

        await tx.ledgerEntry.createMany({
          data: [
            {
              orderId: order.id,
              userId: order.riderId,
              entryType: "RIDER_CASH_COLLECTED",
              amountPoisha: order.totalPoisha,
              note: `COD collected for ${order.orderNumber}`,
            },
            {
              orderId: order.id,
              userId: order.store?.ownerId || null,
              entryType: "ORDER_COMMISSION",
              amountPoisha: order.commissionPoisha,
              note: `Platform commission for ${order.orderNumber}`,
            },
          ],
        });
      }

      return tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus as OrderStatus,
          ...(nextStatus === "DELIVERED" && order.paymentMethod === "COD"
            ? { paymentStatus: "PAID" }
            : {}),
          ...(nextStatus === "CANCELLED" && note ? { cancelReason: note } : {}),
          statusHistory: {
            create: {
              fromStatus: order.status,
              toStatus: nextStatus as OrderStatus,
              changedBy: userId,
              note: note || `Moved to ${nextStatus} by ${userRole}`,
            },
          },
        },
        include: {
          items: true,
          store: { select: { name: true } },
          rider: { select: { name: true, phone: true } },
        },
      });
    });

    emitOrderEvent("order:updated", updatedOrder);
    res.json({ order: updatedOrder });
  } catch (err) {
    next(err);
  }
});

export default router;