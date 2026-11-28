import { describe, it, expect } from "vitest";
import {
  calculateParcelFeePoisha,
  FOOD_GROCERY_TRANSITIONS,
  PARCEL_TRANSITIONS,
  RegisterSchema,
  CreateParcelOrderSchema,
} from "../src/index";

describe("NEXLIVO Core Domain Rules", () => {
  it("calculates parcel fee accurately in integer poisha", () => {
    expect(calculateParcelFeePoisha({ distanceKm: 1.5, weightKg: 0.8, parcelSize: "SMALL" })).toBe(6000);
    expect(calculateParcelFeePoisha({ distanceKm: 4, weightKg: 3, parcelSize: "LARGE" })).toBe(18000);
  });

  it("enforces role-based Food & Grocery state transitions", () => {
    expect(FOOD_GROCERY_TRANSITIONS.PENDING.next).toContain("CONFIRMED");
    expect(FOOD_GROCERY_TRANSITIONS.PENDING.allowedRoles).toContain("SELLER");
    expect(FOOD_GROCERY_TRANSITIONS.READY.allowedRoles).toEqual(["RIDER", "ADMIN"]);
    expect(FOOD_GROCERY_TRANSITIONS.DELIVERED.next).toHaveLength(0);
  });

  it("enforces Parcel state machine transitions", () => {
    expect(PARCEL_TRANSITIONS.REQUESTED.next).toContain("RIDER_ASSIGNED");
    expect(PARCEL_TRANSITIONS.IN_TRANSIT.next).toContain("DELIVERED");
    expect(PARCEL_TRANSITIONS.DELIVERED.next).toHaveLength(0);
  });

  it("validates Bangladeshi phone numbers", () => {
    expect(RegisterSchema.safeParse({ phone: "01712345678", name: "Fariha", password: "password123" }).success).toBe(true);
    expect(RegisterSchema.safeParse({ phone: "01112345678", name: "Fariha", password: "password123" }).success).toBe(false);
  });

  it("blocks parcel booking without prohibited items confirmation", () => {
    expect(CreateParcelOrderSchema.safeParse({
      pickupAddress: "Mirpur 10",
      deliveryAddress: "Mirpur 12",
      distanceKm: 3,
      parcelWeightKg: 1,
      parcelSize: "SMALL",
      parcelDescription: "Books",
      confirmedNoProhibited: false,
    }).success).toBe(false);
  });
});
