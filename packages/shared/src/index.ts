import { z } from "zod";

export const UserRole = z.enum(["CUSTOMER", "SELLER", "RIDER", "ADMIN"]);
export type UserRole = z.infer<typeof UserRole>;

export const OrderType = z.enum(["FOOD", "GROCERY", "PARCEL"]);
export type OrderType = z.infer<typeof OrderType>;

export const FoodGroceryStatus = z.enum([
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "PICKED_UP",
  "ON_THE_WAY",
  "DELIVERED",
  "CANCELLED",
  "FAILED",
]);
export type FoodGroceryStatus = z.infer<typeof FoodGroceryStatus>;

export const ParcelStatus = z.enum([
  "REQUESTED",
  "RIDER_ASSIGNED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RETURNED",
  "FAILED",
]);
export type ParcelStatus = z.infer<typeof ParcelStatus>;

export const DeliveryStatus = z.enum([
  "OFFERED",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
]);
export type DeliveryStatus = z.infer<typeof DeliveryStatus>;

export const FOOD_GROCERY_TRANSITIONS: Record<
  string,
  { next: string[]; allowedRoles: UserRole[] }
> = {
  PENDING: { next: ["CONFIRMED", "CANCELLED"], allowedRoles: ["SELLER", "CUSTOMER", "ADMIN"] },
  CONFIRMED: { next: ["PREPARING", "CANCELLED"], allowedRoles: ["SELLER", "ADMIN"] },
  PREPARING: { next: ["READY", "CANCELLED"], allowedRoles: ["SELLER", "ADMIN"] },
  READY: { next: ["PICKED_UP", "FAILED"], allowedRoles: ["RIDER", "ADMIN"] },
  PICKED_UP: { next: ["ON_THE_WAY", "FAILED"], allowedRoles: ["RIDER", "ADMIN"] },
  ON_THE_WAY: { next: ["DELIVERED", "FAILED"], allowedRoles: ["RIDER", "ADMIN"] },
  DELIVERED: { next: [], allowedRoles: [] },
  CANCELLED: { next: [], allowedRoles: [] },
  FAILED: { next: [], allowedRoles: [] },
};

export const PARCEL_TRANSITIONS: Record<
  string,
  { next: string[]; allowedRoles: UserRole[] }
> = {
  REQUESTED: { next: ["RIDER_ASSIGNED", "CANCELLED"], allowedRoles: ["ADMIN", "CUSTOMER"] },
  RIDER_ASSIGNED: { next: ["PICKED_UP", "CANCELLED"], allowedRoles: ["RIDER", "ADMIN"] },
  PICKED_UP: { next: ["IN_TRANSIT", "FAILED"], allowedRoles: ["RIDER", "ADMIN"] },
  IN_TRANSIT: { next: ["DELIVERED", "RETURNED", "FAILED"], allowedRoles: ["RIDER", "ADMIN"] },
  DELIVERED: { next: [], allowedRoles: [] },
  RETURNED: { next: [], allowedRoles: [] },
  FAILED: { next: [], allowedRoles: [] },
};

// Shared Parcel Fee Calculator (in integer Poisha)
export function calculateParcelFeePoisha(params: {
  distanceKm: number;
  weightKg: number;
  parcelSize: "SMALL" | "MEDIUM" | "LARGE";
  baseFeePoisha?: number;
  perKmFeePoisha?: number;
  perKgFeePoisha?: number;
}): number {
  const base = params.baseFeePoisha ?? 6000; // 60 BDT
  const perKm = params.perKmFeePoisha ?? 1500; // 15 BDT/km
  const perKg = params.perKgFeePoisha ?? 2000; // 20 BDT/kg
  const sizeSurcharge =
    params.parcelSize === "LARGE" ? 5000 : params.parcelSize === "MEDIUM" ? 2000 : 0;

  const extraKm = Math.max(0, params.distanceKm - 2); // First 2 km included in base
  const extraKg = Math.max(0, params.weightKg - 1); // First 1 kg included in base

  return Math.round(base + extraKm * perKm + extraKg * perKg + sizeSurcharge);
}

// Auth Schemas
export const bdPhoneRegex = /^01[3-9]\d{8}$/;

export const RegisterSchema = z.object({
  phone: z.string().regex(bdPhoneRegex, "Invalid Bangladeshi phone number (e.g. 017XXXXXXXX)"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  email: z.string().email().optional(),
  role: z.enum(["CUSTOMER", "SELLER", "RIDER"]).default("CUSTOMER"),
});

export const LoginSchema = z.object({
  phone: z.string().regex(bdPhoneRegex, "Invalid Bangladeshi phone number"),
  password: z.string().min(1, "Password is required"),
});

export const RequestOtpSchema = z.object({
  phone: z.string().regex(bdPhoneRegex, "Invalid Bangladeshi phone number"),
});

export const VerifyOtpSchema = z.object({
  phone: z.string().regex(bdPhoneRegex, "Invalid Bangladeshi phone number"),
  code: z.string().length(6, "OTP must be 6 digits"),
  name: z.string().min(2).optional(),
});

// Seller & Catalog Schemas
export const CreateStoreSchema = z.object({
  name: z.string().min(2, "Store name is required"),
  storeType: z.enum(["FOOD", "GROCERY"]),
  zoneId: z.string().min(1, "Service zone is required"),
  description: z.string().optional(),
  address: z.string().min(3, "Address is required"),
  prepTimeMinutes: z.number().int().min(5).max(180).default(25),
  minOrderPoisha: z.number().int().min(0).default(0),
});

export const CreateCategorySchema = z.object({
  name: z.string().min(2, "Category name is required"),
  sortOrder: z.number().int().default(0),
});

export const CreateProductSchema = z.object({
  categoryId: z.string().optional(),
  name: z.string().min(2, "Product name is required"),
  description: z.string().optional(),
  imageUrl: z.string().url().optional().or(z.literal("")),
  pricePoisha: z.number().int().positive("Price must be greater than 0"),
  unit: z.string().default("piece"),
  stockQty: z.number().int().min(0).default(10),
  optionGroups: z
    .array(
      z.object({
        name: z.string().min(1),
        isRequired: z.boolean().default(false),
        maxSelect: z.number().int().min(1).default(1),
        options: z.array(
          z.object({
            name: z.string().min(1),
            extraPricePoisha: z.number().int().min(0).default(0),
          })
        ),
      })
    )
    .optional(),
});

// Customer Address & Order Schemas
export const CreateAddressSchema = z.object({
  label: z.string().min(1).default("Home"),
  area: z.string().min(2, "Area is required"),
  road: z.string().optional(),
  house: z.string().optional(),
  landmark: z.string().optional(),
});

export const CreateFoodGroceryOrderSchema = z.object({
  storeId: z.string().min(1, "Store ID is required"),
  deliveryAddress: z.string().min(5, "Delivery address is required"),
  paymentMethod: z.enum(["COD", "ONLINE"]).default("COD"),
  promoCode: z.string().trim().max(30).optional(),
  idempotencyKey: z.string().min(8).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(50),
        selectedOptionIds: z.array(z.string()).default([]),
        substitutionNote: z.string().optional(),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export const CreateParcelOrderSchema = z.object({
  pickupAddress: z.string().min(5, "Pickup address is required"),
  deliveryAddress: z.string().min(5, "Dropoff address is required"),
  distanceKm: z.number().min(0.5).max(50),
  parcelWeightKg: z.number().min(0.1).max(25),
  parcelSize: z.enum(["SMALL", "MEDIUM", "LARGE"]),
  parcelDescription: z.string().min(3, "Describe parcel contents"),
  confirmedNoProhibited: z.literal(true, {
    errorMap: () => ({ message: "You must confirm the parcel contains no prohibited items" }),
  }),
  idempotencyKey: z.string().min(8).optional(),
});

export const UpdateOrderStatusSchema = z.object({
  status: z.string().min(1),
  note: z.string().optional(),
  deliveryOtp: z.string().optional(),
});