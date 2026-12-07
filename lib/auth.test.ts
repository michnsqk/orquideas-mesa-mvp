import { afterEach, describe, expect, it } from "vitest";
import {
  getAdminPin,
  getDbRpcPin,
  getStaffPin,
  isAdminPinValid,
  isStaffOrAdminPinValid,
  isStaffPinValid
} from "@/lib/auth";

const originalAdminPin = process.env.ADMIN_PIN;
const originalStaffPin = process.env.STAFF_DEMO_PIN;

afterEach(() => {
  if (originalAdminPin === undefined) delete process.env.ADMIN_PIN;
  else process.env.ADMIN_PIN = originalAdminPin;
  if (originalStaffPin === undefined) delete process.env.STAFF_DEMO_PIN;
  else process.env.STAFF_DEMO_PIN = originalStaffPin;
});

describe("PIN auth separation (Admin vs Staff)", () => {
  it("fails closed when env vars are missing", () => {
    delete process.env.ADMIN_PIN;
    delete process.env.STAFF_DEMO_PIN;

    expect(getAdminPin()).toBe("");
    expect(getStaffPin()).toBe("");
    expect(getDbRpcPin()).toBe("");

    expect(isAdminPinValid("9911")).toBe(false);
    expect(isStaffPinValid("4455")).toBe(false);
    expect(isStaffOrAdminPinValid("9911")).toBe(false);
  });

  it("rejects empty inputs and PINs with whitespace", () => {
    delete process.env.ADMIN_PIN;
    delete process.env.STAFF_DEMO_PIN;

    for (const invalid of ["", " 9911", "9911 ", " 4455 ", "0000", "99110"]) {
      expect(isAdminPinValid(invalid)).toBe(false);
      expect(isStaffPinValid(invalid)).toBe(false);
      expect(isStaffOrAdminPinValid(invalid)).toBe(false);
    }
  });

  it("supports env overrides without breaking getDbRpcPin", () => {
    process.env.ADMIN_PIN = "9911";
    process.env.STAFF_DEMO_PIN = "4455";

    expect(getAdminPin()).toBe("9911");
    expect(getStaffPin()).toBe("4455");
    expect(getDbRpcPin()).toBe("4455");

    expect(isAdminPinValid("9911")).toBe(true);
    expect(isAdminPinValid("4455")).toBe(false);
    expect(isStaffPinValid("4455")).toBe(true);
    expect(isStaffPinValid("9911")).toBe(false);
    expect(isStaffOrAdminPinValid("9911")).toBe(true);
    expect(isStaffOrAdminPinValid("4455")).toBe(true);
  });
});
