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

  const existingStore = await prisma.store.findFirst({
    where: { ownerId: sellerUser.id },
  });

  if (!existingStore) {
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

  console.log("Seed completed successfully!", {
    admin: admin.phone,
    seller: sellerUser.phone,
    rider: riderUser.phone,
    customer: customer.phone,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });