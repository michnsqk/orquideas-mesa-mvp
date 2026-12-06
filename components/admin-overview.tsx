"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Banknote,
  ChefHat,
  CreditCard,
  ExternalLink,
  HandPlatter,
  LayoutGrid,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Tag,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toastError, toastSuccess } from "@/components/ui/toast";
import { money } from "@/lib/menu";
import { getSalesRange } from "@/lib/sales-range";
import type { RestaurantTable, SalesReport, TableSession } from "@/lib/types";

export function AdminOverview({
  pin,
  productCount,
  soldOutCount,
  onNavigateTab
}: {
  pin: string;
  productCount: number;
  soldOutCount: number;
  onNavigateTab: (tab: string) => void;
}) {
  const [sales, setSales] = useState<SalesReport | null>(null);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [resetConfirmTable, setResetConfirmTable] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { from, to } = getSalesRange("day");
    try {
      const [salesRes, tablesRes, sessionsRes] = await Promise.all([
        fetch(
          `/api/admin/sales?pin=${encodeURIComponent(pin)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
          { cache: "no-store" }
        ),
        fetch(`/api/admin/tables?pin=${encodeURIComponent(pin)}`, { cache: "no-store" }),
        fetch(`/api/sessions?list=active&pin=${encodeURIComponent(pin)}`, { cache: "no-store" })
      ]);

      if (salesRes.ok) {
        const s = (await salesRes.json().catch(() => null)) as SalesReport | null;
        if (s?.summary) setSales(s);
      }
      if (tablesRes.ok) {
        const t = (await tablesRes.json().catch(() => [])) as RestaurantTable[];
        if (Array.isArray(t)) setTables(t);
      }
      if (sessionsRes.ok) {
        const sess = (await sessionsRes.json().catch(() => [])) as TableSession[];
        if (Array.isArray(sess)) setSessions(sess);
      }
    } finally {
      setLoading(false);
    }
  }, [pin]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    const interval = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 20000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [load]);

  async function confirmResetAccount() {
    if (!resetConfirmTable) return;
    const targetCode = resetConfirmTable;
    setResetBusy(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tableCode: targetCode, forceNew: true, pin })
      });
      if (res.ok) {
        toastSuccess(`Cuenta de Mesa ${targetCode} reiniciada a $0.`);
        setResetConfirmTable(null);
        await load();
      } else {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        toastError(payload?.error || `No fue posible reiniciar la Mesa ${targetCode}.`);
      }
    } catch {
      toastError(`Error de conexión al reiniciar Mesa ${targetCode}.`);
    } finally {
      setResetBusy(false);
    }
  }

  const openSessionCodes = new Set(
    sessions
      .filter((s) => (s.orders || []).some((o) => o.status !== "cancelled"))
      .map((s) => s.tableCode)
  );
  const activeTablesList = tables.filter((t) => t.active);
  const occupiedCount = activeTablesList.filter(
    (t) => (t.orderCount ?? 0) > 0 || (t.tableTotal ?? 0) > 0 || openSessionCodes.has(t.code)
  ).length;
  const topProducts = (sales?.topProducts ?? []).slice(0, 5);
  const maxQty = Math.max(...topProducts.map((p) => p.quantity), 1);

  const cashSales = sales?.summary.cashSales ?? 0;
  const cardSales = sales?.summary.cardSales ?? 0;
  const unassignedSales = sales?.summary.unassignedSales ?? 0;
  const paymentSum = cashSales + cardSales + unassignedSales;
  const cashPct = paymentSum > 0 ? Math.round((cashSales / paymentSum) * 100) : 0;
  const cardPct = paymentSum > 0 ? Math.round((cardSales / paymentSum) * 100) : 0;
  const unassignedPct = paymentSum > 0 ? Math.max(0, 100 - cashPct - cardPct) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
            Operación en vivo · Hoy
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Resumen ejecutivo
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Ventas del día, mesas con cuenta abierta y platillos líderes en tiempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--paper)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)] shadow-xs ring-1 ring-black/[0.07] transition active:opacity-80 dark:bg-neutral-900 dark:text-neutral-100 dark:ring-white/10"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Actualizar
        </button>
      </div>

      {/* 4 KPI Cards (Apple Health / Material You) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-5">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">Ventas de hoy</span>
            <TrendingUp size={16} />
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums sm:text-3xl">
            {money(sales?.summary.grossSales ?? 0)}
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {sales?.summary.orderCount ?? 0} pedidos entregados
          </p>
        </div>

        <div className="rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-5">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">Ticket promedio</span>
            <Receipt size={16} />
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums sm:text-3xl">
            {money(sales?.summary.averageTicket ?? 0)}
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {sales?.summary.itemsSold ?? 0} platillos vendidos
          </p>
        </div>

        <div className="rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-5">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">Mesas ocupadas</span>
            <Users size={16} />
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums sm:text-3xl">
            {occupiedCount} / {activeTablesList.length || tables.length}
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {sales?.summary.pendingOrders ?? 0} pedido(s) en cocina
          </p>
        </div>

        <div className="rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-5">
          <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
            <span className="text-xs font-semibold">Catálogo activo</span>
            <Activity size={16} />
          </div>
          <p className="mt-3 font-display text-2xl font-bold tabular-nums sm:text-3xl">
            {productCount - soldOutCount} / {productCount}
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            {soldOutCount > 0 ? `${soldOutCount} agotado(s)` : "Todo disponible"}
          </p>
        </div>
      </div>

      {/* Mix de pago de hoy */}
      <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] sm:text-xl">
              Mix de pago de hoy
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Proporción entre efectivo y tarjeta en pedidos entregados hoy.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("sales")}
            className="focus-ring rounded-full bg-black/[0.04] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/[0.08] dark:text-neutral-100"
          >
            Ver corte
          </button>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
          {paymentSum > 0 && (
            <div className="flex h-full w-full">
              {cashPct > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${cashPct}%` }}
                  aria-label={`Efectivo ${cashPct}%`}
                />
              )}
              {cardPct > 0 && (
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${cardPct}%` }}
                  aria-label={`Tarjeta ${cardPct}%`}
                />
              )}
              {unassignedPct > 0 && (
                <div
                  className="h-full bg-neutral-400/70 transition-all dark:bg-neutral-500"
                  style={{ width: `${unassignedPct}%` }}
                  aria-label={`Sin método ${unassignedPct}%`}
                />
              )}
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/[0.03] px-3.5 py-2.5 dark:bg-white/[0.04]">
            <span className="flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              <Banknote size={14} className="text-emerald-600 dark:text-emerald-400" />
              Efectivo
            </span>
            <span className="text-xs font-bold tabular-nums">
              {money(cashSales)} <span className="font-normal text-neutral-400">({cashPct}%)</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/[0.03] px-3.5 py-2.5 dark:bg-white/[0.04]">
            <span className="flex items-center gap-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              <CreditCard size={14} className="text-sky-600 dark:text-sky-400" />
              Tarjeta
            </span>
            <span className="text-xs font-bold tabular-nums">
              {money(cardSales)} <span className="font-normal text-neutral-400">({cardPct}%)</span>
            </span>
          </div>

          {unassignedSales > 0 && (
            <div className="col-span-2 flex items-center justify-between gap-2 rounded-2xl bg-black/[0.03] px-3.5 py-2.5 dark:bg-white/[0.04] sm:col-span-1">
              <span className="flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                <span className="h-2.5 w-2.5 rounded-full bg-neutral-400" />
                Sin asignar
              </span>
              <span className="text-xs font-bold tabular-nums">
                {money(unassignedSales)}{" "}
                <span className="font-normal text-neutral-400">({unassignedPct}%)</span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Acciones rápidas de administración (1 toque) */}
      <section className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          Acciones rápidas
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            {
              tab: "daily",
              label: "Comida corrida",
              hint: "Menú y horarios de hoy",
              icon: UtensilsCrossed
            },
            {
              tab: "promos",
              label: "Nueva promo",
              hint: "Descuentos del día",
              icon: Tag
            },
            {
              tab: "tables",
              label: "Gestionar mesas",
              hint: "Mapa, QR y cuentas",
              icon: LayoutGrid
            },
            {
              tab: "sales",
              label: "Corte de caja",
              hint: "Movimientos y CSV/PDF",
              icon: Wallet
            }
          ].map(({ tab: targetTab, label, hint, icon: Icon }) => (
            <button
              key={targetTab}
              type="button"
              onClick={() => onNavigateTab(targetTab)}
              className="focus-ring flex flex-col items-start gap-2 rounded-[1.4rem] bg-[var(--paper)] p-4 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] transition hover:ring-black/15 active:opacity-80 dark:bg-neutral-900 dark:ring-white/10"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-black/[0.05] text-[var(--ink)] dark:bg-white/[0.08] dark:text-white">
                <Icon size={17} />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--ink)]">{label}</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{hint}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Cuentas abiertas en mesas + Top platillos */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Cuentas abiertas con botón de reinicio 1-clic */}
        <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">
                Cuentas abiertas en mesa
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Reinicia una mesa a $0 si quedó una cuenta anterior sin cerrar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("tables")}
              className="text-xs font-semibold text-neutral-500 underline-offset-4 hover:underline dark:text-neutral-400"
            >
              Ver mesas
            </button>
          </div>

          {sessions.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-black/[0.03] px-4 py-6 text-center text-sm text-neutral-500 dark:bg-white/[0.04] dark:text-neutral-400">
              No hay cuentas abiertas en este momento. Todas las mesas inician en $0.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {sessions.map((sess) => {
                const validOrders = (sess.orders || []).filter((o) => o.status !== "cancelled");
                const total = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
                const people = new Set(
                  validOrders.map((o) => o.customerName?.trim()).filter(Boolean)
                );
                return (
                  <li
                    key={sess.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-black/[0.035] px-4 py-3 dark:bg-white/[0.05]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <strong className="font-display text-base">Mesa {sess.tableCode}</strong>
                        <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[11px] font-semibold tabular-nums dark:bg-white/10">
                          {validOrders.length} ped.
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        {people.size > 0
                          ? `Comensales: ${[...people].join(", ")}`
                          : `Sesión #${sess.id.slice(0, 8)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <strong className="text-base font-bold tabular-nums">{money(total)}</strong>
                      <button
                        type="button"
                        disabled={resetBusy && resetConfirmTable === sess.tableCode}
                        onClick={() => setResetConfirmTable(sess.tableCode)}
                        className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-full bg-neutral-950 px-3 py-1.5 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
                      >
                        <RotateCcw size={12} />
                        Reiniciar $0
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Top 5 platillos hoy */}
        <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold tracking-[-0.02em]">
                Más vendidos hoy
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Top 5 platillos por volumen de venta.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("sales")}
              className="text-xs font-semibold text-neutral-500 underline-offset-4 hover:underline dark:text-neutral-400"
            >
              Corte de caja
            </button>
          </div>

          {topProducts.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-black/[0.03] px-4 py-6 text-center text-sm text-neutral-500 dark:bg-white/[0.04] dark:text-neutral-400">
              Aún no hay pedidos entregados hoy.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {topProducts.map((item) => {
                const pct = Math.max(8, Math.round((item.quantity / maxQty) * 100));
                return (
                  <li key={item.name} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{item.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                        <strong className="text-[var(--ink)]">{item.quantity}×</strong> · {money(item.revenue)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-neutral-950 dark:bg-white"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Accesos rápidos operativos */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { href: "/cocina", label: "Cocina en vivo", icon: ChefHat },
          { href: "/meseros", label: "Tablero meseros", icon: HandPlatter },
          { href: "/llevar", label: "Para llevar", icon: ShoppingBag },
          { href: "/qr", label: "Imprimir QRs", icon: QrCode }
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="focus-ring flex items-center justify-between gap-2 rounded-2xl bg-[var(--paper)] px-4 py-3.5 text-sm font-semibold text-[var(--ink)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] transition hover:ring-black/15 active:opacity-80 dark:bg-neutral-900 dark:ring-white/10"
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon size={17} />
              <span className="truncate">{label}</span>
            </span>
            <ExternalLink size={14} className="shrink-0 text-neutral-400" />
          </Link>
        ))}
      </div>

      {/* Confirmación de reinicio a $0 */}
      <Dialog
        open={Boolean(resetConfirmTable)}
        onOpenChange={(open) => {
          if (!open && !resetBusy) setResetConfirmTable(null);
        }}
      >
        <DialogContent
          initialFocus={false}
          showCloseButton={false}
          overlayClassName="bg-black/45 backdrop-blur-[4px]"
          className="rounded-3xl bg-[var(--paper)] p-6 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
        >
          <DialogTitle className="font-display text-xl font-semibold">
            ¿Reiniciar Mesa {resetConfirmTable} a $0?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Se cerrará la cuenta abierta actual para que los nuevos escaneos QR comiencen en cuenta nueva.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={resetBusy}
              onClick={() => setResetConfirmTable(null)}
              className="focus-ring min-h-11 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-50 dark:bg-white/10 dark:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={resetBusy}
              onClick={() => void confirmResetAccount()}
              className="focus-ring min-h-11 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
            >
              {resetBusy ? "Limpiando…" : "Sí, reiniciar $0"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
