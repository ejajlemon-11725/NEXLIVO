import { PrismaClient, UserRole, OrderType } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

async function main() {
  console.log("Seeding NEXLIVO database...");

  const campusZone = await prisma.serviceZone.upsert({
    where: { name: "Mirpur & Campus Zone" },
    update: {},
    create: {
      name: "Mirpur & Campus Zone",
      feeRules: {
        create: [
          {
            orderType: OrderType.FOOD,
            baseFeePoisha: 4000,
            perKmFeePoisha: 1000,
            commissionBps: 1500,
            minOrderPoisha: 10000,
          },
          {
            orderType: OrderType.GROCERY,
            baseFeePoisha: 5000,
            perKmFeePoisha: 1000,
            commissionBps: 1000,
            minOrderPoisha: 20000,
          },
          {
            orderType: OrderType.PARCEL,
            baseFeePoisha: 6000,
            perKmFeePoisha: 1500,
            perKgFeePoisha: 2000,
            commissionBps: 2000,
            minOrderPoisha: 6000,
          },
        ],
      },
    },
  });

  const defaultPass = hashPassword("123456");

  const admin = await prisma.user.upsert({
    where: { phone: "01700000001" },
    update: {},
    create: {
      phone: "01700000001",
      email: "admin@nexlivo.com",
      name: "NEXLIVO Admin",
      passwordHash: defaultPass,
      role: UserRole.ADMIN,
    },
  });

  const sellerUser = await prisma.user.upsert({
    where: { phone: "01700000002" },
    update: {},
    create: {
      phone: "01700000002",
      email: "seller@nexlivo.com",
      name: "Kacchi Bhai Campus",
      passwordHash: defaultPass,
      role: UserRole.SELLER,
    },
  });

  const grocerySeller = await prisma.user.upsert({
    where: { phone: "01700000005" },
    update: {},
    create: {
      phone: "01700000005",
      email: "grocery@nexlivo.com",
      name: "Swapno Campus Daily",
      passwordHash: defaultPass,
      role: UserRole.SELLER,
    },
  });

  const riderUser = await prisma.user.upsert({
    where: { phone: "01700000003" },
    update: {},
    create: {
      phone: "01700000003",
      name: "Tanvir Rider",
      passwordHash: defaultPass,
      role: UserRole.RIDER,
      riderProfile: {
        create: {
          nidNumber: "1999123456789",
          vehicleType: "MOTORBIKE",
          vehicleNumber: "DHAKA-METRO-LA-12-3456",
          isVerified: true,
          isOnline: true,
        },
      },
    },
  });

  const customer = await prisma.user.upsert({
    where: { phone: "01700000004" },
    update: {},
    create: {
      phone: "01700000004",
      email: "student@nexlivo.com",
      name: "Fariha Student",
      passwordHash: defaultPass,
      role: UserRole.CUSTOMER,
      addresses: {
        create: {
          label: "Hall",
          area: "Mirpur Cantonment",
          road: "Gate 2 Road",
          house: "Osmany Hall, Room 304",
          landmark: "Near Central Mosque",
          isDefault: true,
        },
      },
    },
  });

  // Food Store
  const existingFood = await prisma.store.findFirst({ where: { ownerId: sellerUser.id } });
  if (!existingFood) {
    const store = await prisma.store.create({
      data: {
        ownerId: sellerUser.id,
        zoneId: campusZone.id,
        name: "Campus Biryani & Grill",
        storeType: OrderType.FOOD,
        description: "Authentic Kacchi, Tehari & Shawarma",
        address: "Mirpur 12, Gate 1",
        isApproved: true,
        isOpen: true,
        prepTimeMinutes: 20,
        minOrderPoisha: 12000,
      },
    });

    const catMain = await prisma.category.create({
      data: { storeId: store.id, name: "Biryani & Rice", sortOrder: 1 },
    });

    await prisma.product.create({
      data: {
        storeId: store.id,
        categoryId: catMain.id,
        name: "Special Mutton Kacchi",
        description: "Basmati kacchi with potato and borhani",
        pricePoisha: 28000,
        unit: "plate",
        stockQty: 50,
        optionGroups: {
          create: [
            {
              name: "Portion Size",
              isRequired: true,
              maxSelect: 1,
              options: {
                create: [
                  { name: "Half Plate", extraPricePoisha: 0 },
                  { name: "Full Plate", extraPricePoisha: 12000 },
                ],
              },
            },
            {
              name: "Add-ons",
              isRequired: false,
              maxSelect: 2,
              options: {
                create: [
                  { name: "Extra Egg", extraPricePoisha: 2500 },
                  { name: "Borhani (1 Glass)", extraPricePoisha: 5000 },
                ],
              },
            },
          ],
        },
      },
    });
  }

  // Grocery Store (Milestone 6)
  const existingGrocery = await prisma.store.findFirst({ where: { ownerId: grocerySeller.id } });
  if (!existingGrocery) {
    const gStore = await prisma.store.create({
      data: {
        ownerId: grocerySeller.id,
        zoneId: campusZone.id,
        name: "Campus Fresh Mart (Grocery)",
        storeType: OrderType.GROCERY,
        description: "Daily rice, oil, eggs, vegetables & essentials",
        address: "Mirpur 12, Block C",
        isApproved: true,
        isOpen: true,
        prepTimeMinutes: 15,
        minOrderPoisha: 20000,
      },
    });

    const catStaples = await prisma.category.create({
      data: { storeId: gStore.id, name: "Rice, Oil & Staples", sortOrder: 1 },
    });

    await prisma.product.createMany({
      data: [
        {
          storeId: gStore.id,
          categoryId: catStaples.id,
          name: "Miniket Premium Rice",
          description: "Cleaned & sorted boiled rice",
          pricePoisha: 7500, // 75 BDT/kg
          unit: "kg",
          stockQty: 100,
        },
        {
          storeId: gStore.id,
          categoryId: catStaples.id,
          name: "Rupchanda Soybean Oil",
          description: "Fortified cooking oil",
          pricePoisha: 17500, // 175 BDT/liter
          unit: "liter",
          stockQty: 40,
        },
        {
          storeId: gStore.id,
          categoryId: catStaples.id,
          name: "Farm Fresh Brown Eggs (1 Dozen)",
          description: "12 pieces pack",
          pricePoisha: 15000, // 150 BDT/dozen
          unit: "dozen",
          stockQty: 30,
        },
      ],
    });
  }

  console.log("Seed completed!", { admin: admin.phone, foodSeller: sellerUser.phone, grocerySeller: grocerySeller.phone });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });