import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "@nexlivo/db";

const router = Router();

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const type = req.query.type as "FOOD" | "GROCERY" | undefined;
    const stores = await prisma.store.findMany({
      where: {
        isApproved: true,
        deletedAt: null,
        ...(type ? { storeType: type } : {}),
      },
      include: {
        zone: { select: { id: true, name: true } },
        _count: { select: { products: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ stores });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const store = await prisma.store.findFirst({
      where: { id: req.params.id, deletedAt: null },
      include: {
        zone: true,
        hours: true,
        categories: { orderBy: { sortOrder: "asc" } },
        products: {
          where: { deletedAt: null },
          include: {
            optionGroups: {
              include: { options: true },
            },
          },
        },
      },
    });

    if (!store) {
      res.status(404).json({ error: "Store not found" });
      return;
    }

    res.json({ store });
  } catch (err) {
    next(err);
  }
});

export default router;