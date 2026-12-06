"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock3,
  Copy,
  ExternalLink,
  LayoutGrid,
  List,
  Minus,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Users,
  X
} from "lucide-react";
import { StatusPill } from "@/components/status-pill";
import { TableQrModal } from "@/components/table-qr-modal";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toastError, toastSuccess } from "@/components/ui/toast";
import { money } from "@/lib/menu";
import type { RestaurantTable, TableSession, TableStatus } from "@/lib/types";

type TableFilter = "all" | "occupied" | "pending_payment" | "free" | "inactive";
type ViewMode = "cards" | "map";

function suggestNextTableCode(tables: RestaurantTable[]): string {
  const existing = new Set(tables.map((t) => t.code.toUpperCase()));
  for (let i = 1; i <= 30; i += 1) {
    const candidate = `A${i}`;
    if (!existing.has(candidate)) return candidate;
  }
  for (let i = 1; i <= 30; i += 1) {
    const candidate = `B${i}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `C1`;
}

function formatElapsed(isoDate: string): string {
  const ms = Date.now() - +new Date(isoDate);
  if (!Number.isFinite(ms) || ms < 60_000) return "hace menos de 1 min";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `hace ${hrs}h ${rem}m` : `hace ${hrs}h`;
}

export function TablesAdmin({ pin }: { pin: string }) {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TableFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [editing, setEditing] = useState<RestaurantTable | null>(null);
  const [deleting, setDeleting] = useState<RestaurantTable | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [qrTable, setQrTable] = useState<RestaurantTable | null>(null);
  const [inspectingCode, setInspectingCode] = useState<string | null>(null);
  const [resetConfirmTable, setResetConfirmTable] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [appUrl] = useState(() => {
    const envUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (envUrl && !envUrl.includes("localhost")) return envUrl.replace(/\/$/, "");
    if (typeof window !== "undefined") return window.location.origin;
    return (envUrl || "http://localhost:3000").replace(/\/$/, "");
  });

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setNotice("");
      try {
        const [tablesRes, sessionsRes] = await Promise.all([
          fetch(`/api/admin/tables?pin=${encodeURIComponent(pin)}`, { cache: "no-store" }),
          fetch(`/api/sessions?list=active&pin=${encodeURIComponent(pin)}`, { cache: "no-store" })
        ]);
        const tablesPayload = await tablesRes.json().catch(() => null);
        if (!tablesRes.ok) {
          setNotice(tablesPayload?.error || "No fue posible cargar las mesas");
        } else {
          setTables(Array.isArray(tablesPayload) ? tablesPayload : []);
        }

        if (sessionsRes.ok) {
          const sessPayload = await sessionsRes.json().catch(() => []);
          if (Array.isArray(sessPayload)) setSessions(sessPayload);
        }
      } finally {
        setLoading(false);
      }
    },
    [pin]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    const interval = window.setInterval(() => {
      if (!document.hidden) void loadData(true);
    }, 15000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [loadData]);

  const sessionByTable = useMemo(() => {
    const map = new Map<string, TableSession>();
    for (const sess of sessions) {
      map.set(sess.tableCode.toUpperCase(), sess);
    }
    return map;
  }, [sessions]);

  const enrichedTables = useMemo(() => {
    return tables.map((t) => {
      const code = t.code.toUpperCase();
      const sess = sessionByTable.get(code);
      const validOrders = (sess?.orders || []).filter((o) => o.status !== "cancelled");
      const openSessionTotal = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
      const effectiveTotal = Math.max(t.tableTotal ?? 0, openSessionTotal);
      const effectiveOrderCount = Math.max(t.orderCount ?? 0, validOrders.length);
      const derivedStatus: TableStatus =
        t.status && t.status !== "free"
          ? t.status
          : validOrders.some((o) => ["sent", "accepted", "preparing", "ready"].includes(o.status))
            ? "occupied"
            : validOrders.length > 0
              ? "pending_payment"
              : "free";
      return {
        table: t,
        session: sess ?? null,
        validOrders,
        effectiveTotal,
        effectiveOrderCount,
        status: derivedStatus
      };
    });
  }, [sessionByTable, tables]);

  const counts = useMemo(() => {
    let activeCount = 0;
    let totalCapacity = 0;
    let occupied = 0;
    let pendingPayment = 0;
    let free = 0;
    let inactive = 0;
    let openTotal = 0;

    for (const item of enrichedTables) {
      if (!item.table.active) {
        inactive += 1;
        continue;
      }
      activeCount += 1;
      totalCapacity += item.table.capacity ?? 0;
      openTotal += item.effectiveTotal;
      if (item.status === "occupied") occupied += 1;
      else if (item.status === "pending_payment") pendingPayment += 1;
      else free += 1;
    }

    return {
      total: enrichedTables.length,
      activeCount,
      totalCapacity,
      occupied,
      pendingPayment,
      free,
      inactive,
      openTotal
    };
  }, [enrichedTables]);

  const filteredTables = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("es");
    return enrichedTables.filter(({ table, status }) => {
      if (filter === "inactive" && table.active) return false;
      if (filter !== "all" && filter !== "inactive" && !table.active) return false;
      if (filter === "occupied" && status !== "occupied") return false;
      if (filter === "pending_payment" && status !== "pending_payment") return false;
      if (filter === "free" && status !== "free") return false;
      if (q) {
        return `${table.code} ${table.name || ""}`.toLocaleLowerCase("es").includes(q);
      }
      return true;
    });
  }, [enrichedTables, filter, search]);

  const inspectingEntry = useMemo(() => {
    if (!inspectingCode) return null;
    return (
      enrichedTables.find((e) => e.table.code.toUpperCase() === inspectingCode.toUpperCase()) ?? null
    );
  }, [enrichedTables, inspectingCode]);

  const saveTable = async (
    code: string,
    name: string,
    capacity: number,
    active: boolean
  ): Promise<RestaurantTable | null> => {
    setNotice("");
    const response = await fetch("/api/admin/tables", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        pin,
        table: { ...(editing ?? {}), code, name, capacity, active }
      })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const msg = payload?.error || "No fue posible guardar la mesa";
      setNotice(msg);
      toastError("No se pudo guardar", msg);
      return null;
    }
    const updated = payload as RestaurantTable;
    const isNew = !editing?.id;
    setEditing(null);
    toastSuccess(isNew ? `Mesa ${updated.code} creada` : `Mesa ${updated.code} actualizada`);
    await loadData(true);
    if (isNew) setQrTable(updated);
    return updated;
  };

  async function toggleTableActive(table: RestaurantTable) {
    setTogglingId(table.id);
    try {
      const response = await fetch("/api/admin/tables", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          table: {
            id: table.id,
            code: table.code,
            name: table.name || "",
            capacity: table.capacity ?? 4,
            active: !table.active
          }
        })
      });
      if (!response.ok) {
        toastError("Error", `No se pudo cambiar el estado de la Mesa ${table.code}`);
        return;
      }
      toastSuccess(
        !table.active ? `Mesa ${table.code} activada` : `Mesa ${table.code} desactivada`
      );
      await loadData(true);
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/tables", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, id: deleting.id })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409 && payload?.details) {
          const d = payload.details;
          const msg = `No se puede eliminar la mesa ${deleting.code}: tiene ${d.active_orders ?? 0} pedido(s) activo(s) y ${d.open_sessions ?? 0} sesión(es) abierta(s). Cierra o reinicia la cuenta antes de eliminarla.`;
          setNotice(msg);
          toastError("Mesa en uso", msg);
        } else {
          const msg = payload?.error || "No fue posible eliminar la mesa";
          setNotice(msg);
          toastError("Error al eliminar", msg);
        }
        return;
      }
      toastSuccess(`Mesa ${deleting.code} eliminada`);
      setDeleting(null);
      await loadData(true);
    } finally {
      setDeleteBusy(false);
    }
  }

  async function confirmResetAccount() {
    if (!resetConfirmTable) return;
    setResetBusy(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tableCode: resetConfirmTable, forceNew: true, pin })
      });
      if (!res.ok) {
        toastError("No se pudo reiniciar", `Error al liberar la Mesa ${resetConfirmTable}`);
        return;
      }
      toastSuccess(`Mesa ${resetConfirmTable} liberada ($0)`);
      setResetConfirmTable(null);
      if (inspectingCode?.toUpperCase() === resetConfirmTable.toUpperCase()) {
        setInspectingCode(null);
      }
      await loadData(true);
    } finally {
      setResetBusy(false);
    }
  }

  function copyTableLink(code: string) {
    const link = `${appUrl}/mesa/${encodeURIComponent(code)}`;
    void navigator.clipboard.writeText(link);
    setCopiedCode(code);
    toastSuccess("Enlace copiado", link);
    window.setTimeout(() => setCopiedCode(null), 1800);
  }

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
            Sala en vivo · QRs y cuentas
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Mesas
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Revisa cuentas abiertas por persona, libera mesas en $0 y administra QRs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            aria-label="Actualizar mesas"
            className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--paper)] px-3.5 text-xs font-semibold text-[var(--ink)] ring-1 ring-black/[0.08] transition active:opacity-80 dark:bg-neutral-900 dark:ring-white/10"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
          <Link
            href="/qr"
            className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--paper)] px-3.5 text-xs font-semibold text-[var(--ink)] ring-1 ring-black/[0.08] transition active:opacity-80 dark:bg-neutral-900 dark:ring-white/10"
          >
            <QrCode size={14} /> Hoja QR
          </Link>
          <button
            type="button"
            onClick={() =>
              setEditing({
                id: "",
                code: suggestNextTableCode(tables),
                name: "",
                capacity: 4,
                active: true
              })
            }
            className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white shadow-xs transition active:opacity-80 dark:bg-white dark:text-neutral-950"
          >
            <Plus size={15} /> Nueva mesa
          </button>
        </div>
      </div>

      {/* ── KPIs móviles compactos ── */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl bg-[var(--paper)] p-3.5 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            Mesas activas
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {counts.activeCount}
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Cap. {counts.totalCapacity} personas
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--paper)] p-3.5 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            En servicio
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {counts.occupied + counts.pendingPayment}
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            {counts.occupied} cocina · {counts.pendingPayment} por cobrar
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--paper)] p-3.5 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            Libres
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {counts.free}
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Listas en $0
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--paper)] p-3.5 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
            Consumo abierto
          </p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums">
            {money(counts.openTotal)}
          </p>
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Total acumulado en sala
          </p>
        </div>
      </div>

      {/* ── Buscador + Filtros + Toggle Mapa/Tarjetas ── */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-black/[0.05] px-3.5 py-2.5 dark:bg-white/[0.08]">
            <Search size={16} className="shrink-0 text-neutral-500 dark:text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar mesa (ej. A1, Ventana…)"
              className="min-w-0 flex-1 bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-neutral-500 dark:text-white"
            />
            {search && (
              <button
                type="button"
                aria-label="Limpiar búsqueda de mesas"
                onClick={() => setSearch("")}
                className="grid h-6 w-6 place-items-center rounded-full bg-black/10 text-neutral-600 dark:bg-white/15 dark:text-neutral-200"
              >
                <X size={13} />
              </button>
            )}
          </label>

          <div
            className="inline-flex shrink-0 rounded-full bg-black/[0.055] p-1 dark:bg-white/[0.08]"
            role="group"
            aria-label="Modo de vista de mesas"
          >
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Vista tarjetas"
              className={`focus-ring inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition ${
                viewMode === "cards"
                  ? "bg-[var(--paper)] text-[var(--ink)] shadow-xs dark:bg-neutral-800 dark:text-white"
                  : "text-neutral-500 dark:text-neutral-400"
              }`}
            >
              <List size={14} />
              <span className="hidden sm:inline">Detalle</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              aria-label="Vista mapa"
              className={`focus-ring inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold transition ${
                viewMode === "map"
                  ? "bg-[var(--paper)] text-[var(--ink)] shadow-xs dark:bg-neutral-800 dark:text-white"
                  : "text-neutral-500 dark:text-neutral-400"
              }`}
            >
              <LayoutGrid size={14} />
              <span className="hidden sm:inline">Mapa</span>
            </button>
          </div>
        </div>

        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 py-0.5 md:mx-0 md:px-0">
          {([
            ["all", `Todas (${counts.total})`],
            ["occupied", `Ocupadas (${counts.occupied})`],
            ["pending_payment", `Por cobrar (${counts.pendingPayment})`],
            ["free", `Libres (${counts.free})`],
            ["inactive", `Inactivas (${counts.inactive})`]
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`focus-ring shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition active:opacity-80 ${
                filter === key
                  ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                  : "bg-[var(--paper)] text-neutral-600 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:text-neutral-300 dark:ring-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-500/20 dark:text-red-300">
          {notice}
        </div>
      )}

      {/* ── Lista / Mapa de Mesas ── */}
      {loading && tables.length === 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-[1.5rem] bg-black/[0.06] dark:bg-white/[0.06]"
            />
          ))}
        </div>
      ) : filteredTables.length === 0 ? (
        <div className="rounded-[1.75rem] bg-[var(--paper)] p-10 text-center ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
          <p className="font-display text-lg font-semibold">Sin mesas para mostrar</p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Prueba quitando los filtros o crea una nueva mesa.
          </p>
        </div>
      ) : viewMode === "map" ? (
        /* ── Vista Mapa Compacto (2 cols móvil, 4 desktop) ── */
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {filteredTables.map(({ table, session, effectiveTotal, effectiveOrderCount, status }) => {
            const hasBill = effectiveTotal > 0 || effectiveOrderCount > 0;
            const dotColor = !table.active
              ? "bg-neutral-400"
              : status === "occupied"
                ? "bg-amber-500"
                : status === "pending_payment"
                  ? "bg-orange-500"
                  : "bg-emerald-500";
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => {
                  if (hasBill || session) setInspectingCode(table.code);
                  else setQrTable(table);
                }}
                className={`focus-ring flex flex-col justify-between rounded-[1.5rem] p-4 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 transition active:opacity-80 ${
                  !table.active
                    ? "bg-black/[0.03] opacity-60 ring-black/[0.06] dark:bg-neutral-900/50 dark:ring-white/[0.06]"
                    : hasBill
                      ? "bg-[var(--paper)] ring-amber-500/35 dark:bg-neutral-900 dark:ring-amber-400/35"
                      : "bg-[var(--paper)] ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <strong className="font-display text-2xl font-bold tracking-[-0.02em]">
                    {table.code}
                  </strong>
                  <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                </div>
                {table.name && (
                  <p className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                    {table.name}
                  </p>
                )}
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                    {!table.active
                      ? "Inactiva"
                      : hasBill
                        ? `${effectiveOrderCount} ped.`
                        : "Libre"}
                  </span>
                  <strong className="text-sm font-bold tabular-nums">
                    {hasBill ? money(effectiveTotal) : `${table.capacity || 0} p.`}
                  </strong>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* ── Vista Tarjetas Detalladas (Apple + Pixel móvil) ── */
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredTables.map(({ table, session, validOrders, effectiveTotal, effectiveOrderCount, status }) => {
            const hasBill = effectiveTotal > 0 || effectiveOrderCount > 0 || Boolean(session && validOrders.length > 0);
            const dinerNames = [
              ...new Set(validOrders.map((o) => o.customerName?.trim()).filter(Boolean))
            ];

            return (
              <article
                key={table.id}
                className={`flex flex-col justify-between rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] ring-1 transition dark:bg-neutral-900 sm:p-5 ${
                  !table.active
                    ? "opacity-75 ring-red-500/30 dark:ring-red-400/25"
                    : hasBill
                      ? "ring-amber-500/35 dark:ring-amber-400/30"
                      : "ring-black/[0.06] dark:ring-white/10"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-[var(--ink)]">
                          {table.code}
                        </h2>
                        {!table.active ? (
                          <Badge className="h-auto rounded-full border-0 bg-red-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-300">
                            Inactiva
                          </Badge>
                        ) : status === "occupied" ? (
                          <Badge className="h-auto rounded-full border-0 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                            Ocupada
                          </Badge>
                        ) : status === "pending_payment" ? (
                          <Badge className="h-auto rounded-full border-0 bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-orange-800 dark:text-orange-300">
                            Por cobrar
                          </Badge>
                        ) : (
                          <Badge className="h-auto rounded-full border-0 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Libre
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">
                        {table.name ? `${table.name} · ` : ""}
                        Cap. {table.capacity || 0} personas
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Switch
                        checked={table.active}
                        disabled={togglingId === table.id}
                        aria-label={`Activar o desactivar Mesa ${table.code}`}
                        onCheckedChange={() => void toggleTableActive(table)}
                      />
                    </div>
                  </div>

                  {/* Consumo / Sesión abierta */}
                  {hasBill && table.active && (
                    <div className="mt-3 rounded-2xl bg-black/[0.035] p-3 dark:bg-white/[0.05]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                          {effectiveOrderCount} {effectiveOrderCount === 1 ? "pedido" : "pedidos"}
                          {session?.createdAt ? ` · ${formatElapsed(session.createdAt)}` : ""}
                        </span>
                        <strong className="font-display text-lg font-bold tabular-nums">
                          {money(effectiveTotal)}
                        </strong>
                      </div>
                      {dinerNames.length > 0 && (
                        <p className="mt-1 truncate text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                          👤 {dinerNames.join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Acciones de la tarjeta */}
                <div className="mt-3.5 space-y-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                  {hasBill && table.active && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectingCode(table.code)}
                        className="focus-ring inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-black/[0.06] px-3 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/[0.1] dark:text-white"
                      >
                        <Receipt size={13} /> Ver cuenta
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetConfirmTable(table.code)}
                        className="focus-ring inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-3 text-xs font-semibold text-white transition active:opacity-80 dark:bg-white dark:text-neutral-950"
                      >
                        <RotateCcw size={12} /> Reiniciar $0
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setQrTable(table)}
                        aria-label={`Ver código QR de la mesa ${table.code}`}
                        className="focus-ring inline-flex h-8 items-center gap-1 rounded-full bg-black/[0.05] px-2.5 text-[11px] font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/[0.08] dark:text-neutral-200"
                      >
                        <QrCode size={13} /> QR
                      </button>
                      <button
                        type="button"
                        onClick={() => copyTableLink(table.code)}
                        aria-label={`Copiar enlace de mesa ${table.code}`}
                        className="focus-ring inline-flex h-8 items-center gap-1 rounded-full bg-black/[0.05] px-2.5 text-[11px] font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/[0.08] dark:text-neutral-200"
                      >
                        {copiedCode === table.code ? <Check size={13} /> : <Copy size={13} />}
                        {copiedCode === table.code ? "Copiado" : "Link"}
                      </button>
                      <a
                        href={`/mesa/${encodeURIComponent(table.code)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Abrir vista cliente de mesa ${table.code}`}
                        className="focus-ring inline-flex h-8 items-center gap-1 rounded-full bg-black/[0.05] px-2.5 text-[11px] font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/[0.08] dark:text-neutral-200"
                      >
                        <ExternalLink size={12} /> Probar
                      </a>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Editar mesa ${table.code}`}
                        onClick={() => setEditing(table)}
                        className="focus-ring grid h-8 w-8 place-items-center rounded-full bg-black/[0.05] text-neutral-600 transition active:opacity-80 dark:bg-white/[0.08] dark:text-neutral-300"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Eliminar mesa ${table.code}`}
                        onClick={() => setDeleting(table)}
                        className="focus-ring grid h-8 w-8 place-items-center rounded-full bg-black/[0.05] text-neutral-600 transition hover:bg-red-500/15 hover:text-red-600 active:opacity-80 dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-red-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── Sheet: Detalle de cuenta en vivo de una mesa ── */}
      {inspectingEntry && (
        <TableAccountSheet
          entry={inspectingEntry}
          onClose={() => setInspectingCode(null)}
          onRequestReset={() => setResetConfirmTable(inspectingEntry.table.code)}
        />
      )}

      {/* ── Sheet: Editor de mesa ── */}
      {editing && (
        <TableEditorSheet
          table={editing}
          tables={tables}
          onClose={() => setEditing(null)}
          onSave={saveTable}
        />
      )}

      {/* ── Confirmación de reinicio a $0 ── */}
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
            ¿Liberar Mesa {resetConfirmTable} en $0?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Se cerrará la cuenta abierta actual para que los siguientes clientes empiecen desde cero al escanear el QR.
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
              {resetBusy ? "Liberando…" : "Sí, reiniciar $0"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Confirmación de borrado ── */}
      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open && !deleteBusy) setDeleting(null);
        }}
      >
        <DialogContent
          initialFocus={false}
          showCloseButton={false}
          overlayClassName="bg-black/45 backdrop-blur-[4px]"
          className="rounded-3xl bg-[var(--paper)] p-6 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
        >
          <DialogTitle className="font-display text-xl font-semibold">
            ¿Eliminar la Mesa {deleting?.code}?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Esta acción no se puede deshacer.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => setDeleting(null)}
              className="focus-ring min-h-11 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-50 dark:bg-white/10 dark:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => void confirmDelete()}
              className="focus-ring min-h-11 rounded-full bg-red-600 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50"
            >
              {deleteBusy ? "Eliminando…" : "Eliminar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <TableQrModal table={qrTable} appUrl={appUrl} onClose={() => setQrTable(null)} />
    </div>
  );
}

function TableAccountSheet({
  entry,
  onClose,
  onRequestReset
}: {
  entry: {
    table: RestaurantTable;
    session: TableSession | null;
    validOrders: NonNullable<TableSession["orders"]>;
    effectiveTotal: number;
    effectiveOrderCount: number;
    status: TableStatus;
  };
  onClose: () => void;
  onRequestReset: () => void;
}) {
  const [splitCount, setSplitCount] = useState(2);
  const splitAmount = splitCount > 0 ? entry.effectiveTotal / splitCount : entry.effectiveTotal;

  const byPerson = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number }>();
    for (const ord of entry.validOrders) {
      const label = ord.customerName?.trim() || "Mesa general";
      const existing = map.get(label) || { name: label, count: 0, total: 0 };
      existing.count += 1;
      existing.total += Number(ord.total || 0);
      map.set(label, existing);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [entry.validOrders]);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent
        variant="sheet"
        initialFocus={false}
        showCloseButton={false}
        overlayClassName="bg-black/45 backdrop-blur-[4px]"
        className="gap-0 bg-[var(--paper)] p-0 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500 dark:text-neutral-400">
              {entry.status === "occupied" ? "En servicio" : "Por cobrar"}
              {entry.session?.createdAt ? ` · ${formatElapsed(entry.session.createdAt)}` : ""}
            </p>
            <DialogTitle className="font-display text-2xl font-semibold tracking-[-0.025em]">
              Cuenta · Mesa {entry.table.code}
            </DialogTitle>
          </div>
          <button
            type="button"
            aria-label="Cerrar detalle de mesa"
            onClick={onClose}
            className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-black/[0.06] text-[var(--ink)] transition active:opacity-75 dark:bg-white/[0.1] dark:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4">
          {byPerson.length > 0 && (
            <div className="rounded-2xl bg-black/[0.035] p-3.5 dark:bg-white/[0.05]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500 dark:text-neutral-400">
                División por persona ({byPerson.length})
              </p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {byPerson.map((person) => (
                  <li key={person.name} className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">
                      👤 {person.name}{" "}
                      <span className="text-xs text-neutral-500 dark:text-neutral-400">
                        ({person.count})
                      </span>
                    </span>
                    <strong className="tabular-nums">{money(person.total)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {entry.validOrders.length > 0 ? (
            <div className="space-y-2.5">
              {entry.validOrders.map((ord) => (
                <article
                  key={ord.id}
                  className="rounded-2xl bg-black/[0.025] p-3.5 ring-1 ring-black/[0.05] dark:bg-white/[0.04] dark:ring-white/[0.08]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <strong className="text-sm">{ord.folio}</strong>
                      {ord.customerName && (
                        <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-semibold dark:bg-white/10">
                          👤 {ord.customerName}
                        </span>
                      )}
                      <StatusPill status={ord.status} />
                    </div>
                    <strong className="text-sm font-bold tabular-nums">{money(ord.total)}</strong>
                  </div>
                  <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                    {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(" · ")}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl bg-black/[0.03] px-4 py-6 text-center text-sm text-neutral-500 dark:bg-white/[0.04] dark:text-neutral-400">
              No hay folios activos registrados en la sesión de esta mesa.
            </p>
          )}

          <div className="rounded-2xl bg-black/[0.035] p-3.5 dark:bg-white/[0.05]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500 dark:text-neutral-400">
              Dividir en partes iguales
            </p>
            <div className="mt-2.5 flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Restar personas"
                onClick={() => setSplitCount((v) => Math.max(1, v - 1))}
                className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-[var(--paper)] ring-1 ring-black/[0.08] dark:bg-neutral-800 dark:ring-white/10"
              >
                <Minus size={15} />
              </button>
              <strong className="w-7 text-center text-base tabular-nums">{splitCount}</strong>
              <button
                type="button"
                aria-label="Sumar personas"
                onClick={() => setSplitCount((v) => Math.min(20, v + 1))}
                className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-[var(--paper)] ring-1 ring-black/[0.08] dark:bg-neutral-800 dark:ring-white/10"
              >
                <Plus size={15} />
              </button>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">personas</span>
              <strong className="ml-auto font-display text-lg font-bold tabular-nums">
                {money(splitAmount)} c/u
              </strong>
            </div>
          </div>
        </div>

        <div className="border-t border-black/[0.06] bg-[var(--paper)] px-5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] dark:border-white/[0.08] dark:bg-neutral-900">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
              <Clock3 size={13} /> Total acumulado
            </span>
            <strong className="font-display text-2xl font-bold tabular-nums">
              {money(entry.effectiveTotal)}
            </strong>
          </div>
          <button
            type="button"
            onClick={onRequestReset}
            className="focus-ring flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-neutral-950 px-5 text-sm font-semibold text-white transition active:opacity-85 dark:bg-white dark:text-neutral-950"
          >
            <RotateCcw size={16} /> Cerrar cuenta y liberar mesa ($0)
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TableEditorSheet({
  table,
  tables,
  onClose,
  onSave
}: {
  table: RestaurantTable;
  tables: RestaurantTable[];
  onClose: () => void;
  onSave: (code: string, name: string, capacity: number, active: boolean) => Promise<RestaurantTable | null>;
}) {
  const [code, setCode] = useState(table.code);
  const [name, setName] = useState(table.name ?? "");
  const [capacity, setCapacity] = useState((table.capacity ?? 4).toString());
  const [active, setActive] = useState(table.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!/^[A-Z][0-9]{1,2}$/.test(trimmed)) {
      setError("Usa una letra seguida de 1 o 2 números (ej. A1, B4, C1).");
      return;
    }
    const duplicate = tables.some(
      (t) => t.code.trim().toUpperCase() === trimmed && t.id !== table.id
    );
    if (duplicate) {
      setError(`Ya existe una mesa con el código "${trimmed}". Usa otro código.`);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await onSave(trimmed, name.trim(), parseInt(capacity, 10) || 0, active);
      if (saved) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent
        variant="sheet"
        initialFocus={false}
        showCloseButton={false}
        overlayClassName="bg-black/45 backdrop-blur-[4px]"
        className="gap-0 bg-[var(--paper)] p-0 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
          <DialogTitle className="font-display text-2xl font-semibold tracking-[-0.025em]">
            {table.id ? `Editar Mesa ${table.code}` : "Nueva mesa"}
          </DialogTitle>
          <button
            type="button"
            aria-label="Cerrar editor de mesa"
            onClick={onClose}
            disabled={saving}
            className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-black/[0.06] text-[var(--ink)] transition active:opacity-75 dark:bg-white/[0.1] dark:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {error && (
            <p className="rounded-2xl bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-700 ring-1 ring-red-500/20 dark:text-red-300">
              {error}
            </p>
          )}

          <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300">
            Código de mesa (ej. A1, B4, C1)
            <input
              className="mt-1.5 h-12 w-full rounded-2xl bg-black/[0.045] px-4 text-base font-bold uppercase text-[var(--ink)] outline-none ring-1 ring-transparent focus:bg-[var(--paper)] focus:ring-black/15 dark:bg-white/[0.08] dark:text-white dark:focus:bg-neutral-800 dark:focus:ring-white/25"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ej: A5"
              maxLength={3}
              required
              disabled={saving}
            />
          </label>

          <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300">
            Nombre o zona (opcional)
            <input
              className="mt-1.5 h-12 w-full rounded-2xl bg-black/[0.045] px-4 text-base text-[var(--ink)] outline-none ring-1 ring-transparent focus:bg-[var(--paper)] focus:ring-black/15 dark:bg-white/[0.08] dark:text-white dark:focus:bg-neutral-800 dark:focus:ring-white/25"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Ventana, Terraza…"
              maxLength={80}
              disabled={saving}
            />
          </label>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-neutral-600 dark:text-neutral-300">
              <span className="flex items-center gap-1.5">
                <Users size={14} /> Capacidad (personas)
              </span>
              <div className="flex gap-1.5">
                {[2, 4, 6, 8].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCapacity(String(preset))}
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                      Number(capacity) === preset
                        ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                        : "bg-black/[0.055] text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300"
                    }`}
                  >
                    {preset}p
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              className="mt-2 h-11 w-full rounded-2xl bg-black/[0.045] px-4 text-base text-[var(--ink)] outline-none ring-1 ring-transparent focus:bg-[var(--paper)] focus:ring-black/15 dark:bg-white/[0.08] dark:text-white"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              min={0}
              max={50}
              disabled={saving}
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-black/[0.035] px-4 py-3 dark:bg-white/[0.05]">
            <span className="text-sm font-semibold">Mesa activa para QR</span>
            <Switch checked={active} onCheckedChange={setActive} disabled={saving} />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="focus-ring min-h-12 rounded-full bg-black/[0.06] px-4 text-sm font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-50 dark:bg-white/10 dark:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="focus-ring min-h-12 rounded-full bg-neutral-950 px-4 text-sm font-semibold text-white transition active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
            >
              {saving ? "Guardando…" : table.id ? "Guardar cambios" : "Crear mesa"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
