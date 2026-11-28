import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "@nexlivo/db";
import { CreateAddressSchema, CreateFoodGroceryOrderSchema } from "@nexlivo/shared";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

router.use(requireAuth);

// Saved Customer Addresses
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

// Create Food/Grocery Order (Transactional + Idempotent + Snapshot + Stock Check)
router.post(
  "/",
  requireRole("CUSTOMER", "ADMIN"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = CreateFoodGroceryOrderSchema.parse(req.body);

      // 1. Idempotency check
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

      // 2. Validate Store & Fee Rule
      const store = await prisma.store.findFirst({
        where: { id: data.storeId, isApproved: true, deletedAt: null },
        include: {
          zone: { include: { feeRules: true } },
        },
      });

      if (!store) {
        res.status(404).json({ error: "Store not found or not approved" });
        return;
      }
      if (!store.isOpen) {
        res.status(400).json({ error: "Store is currently closed" });
        return;
      }

      // 3. Load products & options from DB to compute authoritative integer poisha prices
      const productIds = [...new Set(data.items.map((i) => i.productId))];
      const dbProducts = await prisma.product.findMany({
        where: {
          id: { in: productIds },
          storeId: store.id,
          deletedAt: null,
        },
        include: {
          optionGroups: { include: { options: true } },
        },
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
      const totalPoisha = subtotalPoisha + deliveryFeePoisha;

      const orderNumber = `NX-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      // 4. Atomic Transaction: Verify & Decrement Stock + Create Order + Status History
      const createdOrder = await prisma.$transaction(async (tx) => {
        // Aggregate required qty per product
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
            paymentMethod: "COD",
            paymentStatus: "UNPAID",
            pickupAddress: store.address,
            deliveryAddress: data.deliveryAddress,
            items: { create: preparedItems },
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: "PENDING",
                changedBy: req.user!.userId,
                note: "Order placed by customer (COD)",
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

      res.status(201).json({ order: createdOrder });
    } catch (err) {
      next(err);
    }
  }
);

// Customer's own order history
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

export default router;