"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toastError, toastSuccess } from "@/components/ui/toast";

type DrinkFlavor = {
  id: string;
  drinkType: string;
  name: string;
  priceModifier: number;
  active: boolean;
  sortOrder: number;
};

type DrinkFilter = "all" | "cafe" | "malteada" | "licuado" | "agua-fruta";

const DRINK_LABELS: Record<string, string> = {
  cafe: "Café",
  malteada: "Malteada",
  licuado: "Licuado",
  "agua-fruta": "Agua de fruta"
};

const DRINK_TYPES = ["cafe", "malteada", "licuado", "agua-fruta"] as const;

export function DrinksAdmin({ pin }: { pin: string }) {
  const [flavors, setFlavors] = useState<DrinkFlavor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<DrinkFlavor | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [filterType, setFilterType] = useState<DrinkFilter>("all");
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newType, setNewType] = useState("cafe");

  const loadFlavors = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/admin/drink-flavors?pin=${encodeURIComponent(pin)}`,
        { cache: "no-store" }
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || "Error al cargar sabores");
      } else {
        setFlavors(Array.isArray(payload) ? payload : []);
      }
    } finally {
      setLoading(false);
    }
  }, [pin]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadFlavors(), 0);
    return () => window.clearTimeout(timer);
  }, [loadFlavors]);

  async function toggleFlavor(flavor: DrinkFlavor) {
    setTogglingId(flavor.id);
    try {
      const response = await fetch("/api/admin/drink-flavors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          id: flavor.id,
          drinkType: flavor.drinkType,
          name: flavor.name,
          priceModifier: flavor.priceModifier,
          active: !flavor.active,
          sortOrder: flavor.sortOrder
        })
      });
      if (!response.ok) {
        toastError("Error al actualizar sabor.");
        return;
      }
      toastSuccess(
        flavor.active
          ? `${flavor.name} desactivado.`
          : `${flavor.name} activado.`
      );
      await loadFlavors();
    } finally {
      setTogglingId(null);
    }
  }

  async function createFlavor(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    const price = Number(newPrice) || 0;
    if (!name) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/drink-flavors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          id: null,
          drinkType: newType,
          name,
          priceModifier: price,
          active: true,
          sortOrder: 0
        })
      });
      if (!response.ok) {
        toastError("Error al crear sabor.");
        return;
      }
      setNewName("");
      setNewPrice("");
      toastSuccess(`Sabor "${name}" agregado.`);
      await loadFlavors();
    } finally {
      setSaving(false);
    }
  }

  async function confirmDeleteFlavor() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch("/api/admin/drink-flavors", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, id: deleting.id })
      });
      if (!response.ok) {
        toastError("Error al eliminar sabor.");
        return;
      }
      toastSuccess(`Sabor "${deleting.name}" eliminado.`);
      setDeleting(null);
      await loadFlavors();
    } finally {
      setDeleteBusy(false);
    }
  }

  const visibleTypes =
    filterType === "all" ? [...DRINK_TYPES] : DRINK_TYPES.filter((t) => t === filterType);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
            Sabores de Bebidas
          </h2>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Configura café, malteada, licuado y agua de fruta. Desactiva los que no haya hoy.
          </p>
        </div>
        <button
          type="button"
          className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--paper)] px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-xs ring-1 ring-black/[0.07] transition active:opacity-80 disabled:opacity-50 dark:bg-neutral-900 dark:text-neutral-100 dark:ring-white/10"
          onClick={() => void loadFlavors()}
          disabled={loading}
        >
          <RefreshCw className={loading ? "animate-spin" : ""} size={15} />
          {loading ? "Cargando" : "Actualizar"}
        </button>
      </div>

      {/* Add new */}
      <form
        onSubmit={(e) => void createFlavor(e)}
        className="grid gap-3 rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:grid-cols-[150px_1fr_115px_auto] sm:items-end"
      >
        <label className="block">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Bebida</span>
          <select
            className="mt-1 block min-h-11 w-full rounded-2xl bg-black/[0.04] px-3 py-2 text-base text-[var(--ink)] outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
          >
            {DRINK_TYPES.map((t) => (
              <option key={t} value={t} className="bg-[var(--paper)] text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100">
                {DRINK_LABELS[t]}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Sabor / Opción
          </span>
          <input
            className="mt-1 block min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base text-[var(--ink)] placeholder:text-neutral-400 outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
            placeholder="Ej: Fresa, Horchata…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Extra ($)
          </span>
          <input
            className="mt-1 block min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base text-[var(--ink)] placeholder:text-neutral-400 outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
            type="number"
            min="0"
            inputMode="decimal"
            placeholder="0"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
          />
        </label>

        <button
          type="submit"
          className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
          disabled={!newName.trim() || saving}
        >
          <Plus size={15} />
          {saving ? "Agregando…" : "Agregar"}
        </button>
      </form>

      {/* Filter pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            { key: "all", label: `Todos (${flavors.length})` },
            ...DRINK_TYPES.map((t) => ({
              key: t,
              label: `${DRINK_LABELS[t]} (${flavors.filter((f) => f.drinkType === t).length})`
            }))
          ] as Array<{ key: DrinkFilter; label: string }>
        ).map((pill) => {
          const active = filterType === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilterType(pill.key)}
              className={`focus-ring shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition active:opacity-80 ${
                active
                  ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                  : "bg-[var(--paper)] text-neutral-600 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:text-neutral-300 dark:ring-white/10"
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* List grouped by drink type */}
      <div className="space-y-4">
        {visibleTypes.map((drinkType) => {
          const typeFlavors = flavors.filter((f) => f.drinkType === drinkType);
          const activeCount = typeFlavors.filter((f) => f.active).length;
          return (
            <section
              key={drinkType}
              className="rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-5"
            >
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">
                  {DRINK_LABELS[drinkType]}
                </h3>
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  {activeCount} / {typeFlavors.length} activos
                </span>
              </div>

              <div className="space-y-2">
                {typeFlavors.length === 0 && (
                  <p className="rounded-2xl bg-black/[0.03] py-6 text-center text-sm text-neutral-500 dark:bg-white/[0.04] dark:text-neutral-400">
                    Sin sabores en esta categoría.
                  </p>
                )}
                {typeFlavors.map((flavor) => (
                  <div
                    key={flavor.id}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 transition ${
                      flavor.active
                        ? "bg-black/[0.035] dark:bg-white/[0.05]"
                        : "bg-black/[0.02] opacity-60 dark:bg-white/[0.02]"
                    }`}
                  >
                    <Switch
                      checked={flavor.active}
                      disabled={togglingId === flavor.id}
                      aria-label={`Activar o desactivar ${flavor.name}`}
                      onCheckedChange={() => void toggleFlavor(flavor)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[var(--ink)]">{flavor.name}</p>
                      {flavor.priceModifier > 0 && (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400">
                          +${flavor.priceModifier}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/[0.05] text-neutral-600 transition active:opacity-80 hover:bg-red-500/12 hover:text-red-600 dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-red-400"
                      onClick={() => setDeleting(flavor)}
                      aria-label={`Eliminar sabor ${flavor.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* Delete confirm dialog */}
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
            ¿Eliminar sabor &ldquo;{deleting?.name}&rdquo;?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Se quitará de las opciones de {deleting ? DRINK_LABELS[deleting.drinkType] || "bebidas" : "bebidas"}.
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
              onClick={() => void confirmDeleteFlavor()}
              className="focus-ring min-h-11 rounded-full bg-red-600 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50"
            >
              {deleteBusy ? "Eliminando…" : "Sí, eliminar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
