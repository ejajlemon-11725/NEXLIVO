import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "@nexlivo/db";
import {
  CreateStoreSchema,
  CreateCategorySchema,
  CreateProductSchema,
} from "@nexlivo/shared";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();

// All routes require authenticated SELLER
router.use(requireAuth, requireRole("SELLER"));

// Get active service zones for store onboarding
router.get("/zones", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const zones = await prisma.serviceZone.findMany({ where: { isActive: true } });
    res.json({ zones });
  } catch (err) {
    next(err);
  }
});

// Get seller's own store with categories & products
router.get("/my-store", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const store = await prisma.store.findFirst({
      where: { ownerId: req.user!.userId, deletedAt: null },
      include: {
        zone: true,
        categories: { orderBy: { sortOrder: "asc" } },
        products: {
          where: { deletedAt: null },
          include: { optionGroups: { include: { options: true } }, category: true },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    res.json({ store });
  } catch (err) {
    next(err);
  }
});

// Create seller store (1 store per seller in MVP)
router.post("/store", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = CreateStoreSchema.parse(req.body);
    const existing = await prisma.store.findFirst({
      where: { ownerId: req.user!.userId, deletedAt: null },
    });
    if (existing) {
      res.status(409).json({ error: "You already have a registered store" });
      return;
    }

    const store = await prisma.store.create({
      data: {
        ...data,
        ownerId: req.user!.userId,
        isApproved: false, // Requires Admin approval
      },
    });
    res.status(201).json({ store });
  } catch (err) {
    next(err);
  }
});

// Toggle store open/busy status
router.patch("/store/toggle-open", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const store = await prisma.store.findFirst({
      where: { ownerId: req.user!.userId, deletedAt: null },
    });
    if (!store) {
      res.status(404).json({ error: "Store not found" });
      return;
    }

    const updated = await prisma.store.update({
      where: { id: store.id },
      data: { isOpen: !store.isOpen },
    });
    res.json({ store: updated });
  } catch (err) {
    next(err);
  }
});

// Add category to seller's store
router.post("/categories", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = CreateCategorySchema.parse(req.body);
    const store = await prisma.store.findFirst({
      where: { ownerId: req.user!.userId, deletedAt: null },
    });
    if (!store) {
      res.status(404).json({ error: "Create your store first" });
      return;
    }

    const category = await prisma.category.create({
      data: { storeId: store.id, name: data.name, sortOrder: data.sortOrder },
    });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

// Add product (with optional optionGroups & stock)
router.post("/products", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = CreateProductSchema.parse(req.body);
    const store = await prisma.store.findFirst({
      where: { ownerId: req.user!.userId, deletedAt: null },
    });
    if (!store) {
      res.status(404).json({ error: "Create your store first" });
      return;
    }

    const product = await prisma.product.create({
      data: {
        storeId: store.id,
        categoryId: data.categoryId || null,
        name: data.name,
        description: data.description,
        imageUrl: data.imageUrl || null,
        pricePoisha: data.pricePoisha,
        unit: data.unit,
        stockQty: data.stockQty,
        optionGroups: data.optionGroups
          ? {
              create: data.optionGroups.map((g) => ({
                name: g.name,
                isRequired: g.isRequired,
                maxSelect: g.maxSelect,
                options: {
                  create: g.options.map((o) => ({
                    name: o.name,
                    extraPricePoisha: o.extraPricePoisha,
                  })),
                },
              })),
            }
          : undefined,
      },
      include: { optionGroups: { include: { options: true } } },
    });

    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

// Toggle product availability or update stock (with ownership check)
router.patch("/products/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const product = await prisma.product.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: { store: true },
    });

    if (!product || product.store.ownerId !== req.user!.userId) {
      res.status(403).json({ error: "Forbidden: you do not own this product" });
      return;
    }

    const { isAvailable, stockQty } = req.body;
    const updated = await prisma.product.update({
      where: { id: product.id },
      data: {
        ...(typeof isAvailable === "boolean" ? { isAvailable } : {}),
        ...(typeof stockQty === "number" ? { stockQty } : {}),
      },
    });
    res.json({ product: updated });
  } catch (err) {
    next(err);
  }
});

export default router;