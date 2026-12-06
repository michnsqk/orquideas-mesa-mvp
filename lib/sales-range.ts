export type SalesPeriod = "day" | "yesterday" | "week" | "month";

/**
 * Calcula un rango ISO datetime (`from < to`) compatible con `/api/admin/sales`
 * y `/api/admin/cash-adjustments`.
 */
export function getSalesRange(
  period: SalesPeriod,
  now: Date = new Date()
): { from: string; to: string } {
  const from = new Date(now);
  const to = new Date(now);

  if (period === "yesterday") {
    from.setDate(from.getDate() - 1);
    from.setHours(0, 0, 0, 0);
    to.setHours(0, 0, 0, 0);
  } else {
    to.setHours(24, 0, 0, 0);
    if (period === "day") {
      from.setHours(0, 0, 0, 0);
    } else if (period === "week") {
      from.setDate(from.getDate() - 6);
      from.setHours(0, 0, 0, 0);
    } else {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    }
  }

  return { from: from.toISOString(), to: to.toISOString() };
}
