import { timingSafeEqual } from "node:crypto";

function safeEqualPin(input: string, expected: string): boolean {
  if (typeof input !== "string" || typeof expected !== "string") return false;
  if (!input || !expected) return false;
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** PIN del personal operativo (cocina y meseros). Sin fallback: si falta la variable, ningún PIN es válido. */
export function getStaffPin(): string {
  return (process.env.STAFF_DEMO_PIN || "").trim();
}

/** PIN exclusivo de administración. Sin fallback: si falta la variable, ningún PIN es válido. */
export function getAdminPin(): string {
  return (process.env.ADMIN_PIN || "").trim();
}

/**
 * PIN interno para los RPCs de Supabase que validan `restaurants.demo_pin_hash`.
 * Debe corresponder al hash almacenado en BD (`STAFF_DEMO_PIN`).
 */
export function getDbRpcPin(): string {
  return getStaffPin();
}

export function isAdminPinValid(pin: string): boolean {
  return safeEqualPin(pin, getAdminPin());
}

export function isStaffPinValid(pin: string): boolean {
  return safeEqualPin(pin, getStaffPin());
}

export function isStaffOrAdminPinValid(pin: string): boolean {
  return isStaffPinValid(pin) || isAdminPinValid(pin);
}
