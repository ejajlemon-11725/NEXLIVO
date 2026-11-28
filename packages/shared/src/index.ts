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

// Auth Schemas (Bangladesh Phone Format: 01XXXXXXXXX)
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