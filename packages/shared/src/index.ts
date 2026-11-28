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
