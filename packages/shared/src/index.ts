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

// Seller & Catalog Schemas (Milestone 2)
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