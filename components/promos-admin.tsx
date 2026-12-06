"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgePercent, Plus, RefreshCw, Tag, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toastError, toastSuccess } from "@/components/ui/toast";
import { money } from "@/lib/menu";
import type { Product, Promotion } from "@/lib/types";

type PromoFilter = "all" | "active" | "inactive";

function promoPrice(
  product: { price: number },
  discountType: "percent" | "fixed",
  discountValue: number
) {
  if (discountType === "percent") {
    return Math.max(0, Math.round(product.price * (1 - discountValue / 100)));
  }
  return Math.max(0, product.price - discountValue);
}

export function PromosAdmin({ pin }: { pin: string }) {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<PromoFilter>("all");
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    discountType: "fixed" as "percent" | "fixed",
    discountValue: "20",
    targetProductId: "",
    isActive: true
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/promotions?pin=${encodeURIComponent(pin)}`, {
        cache: "no-store"
      });
      if (!response.ok) return;
      const rows = (await response.json()) as Promotion[];
      setPromotions(Array.isArray(rows) ? rows : []);
    } finally {
      setLoading(false);
    }
  }, [pin]);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (!active) return;
      void load();
      try {
        const r = await fetch(`/api/admin/products?pin=${encodeURIComponent(pin)}`, {
          cache: "no-store"
        });
        if (!active) return;
        if (r.ok) {
          const rows = await r.json();
          if (Array.isArray(rows) && rows.length && active) {
            setProducts(rows);
          }
        }
      } catch {
        // ignore
      }
    };
    const timer = window.setTimeout(() => void fetchData(), 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [load, pin]);

  async function toggle(promotion: Promotion) {
    const next = !promotion.isActive;
    setPromotions((current) =>
      current.map((item) => (item.id === promotion.id ? { ...item, isActive: next } : item))
    );
    const response = await fetch(`/api/admin/promotions?pin=${encodeURIComponent(pin)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        id: promotion.id,
        title: promotion.title,
        discountType: promotion.discountType,
        discountValue: promotion.discountValue,
        targetProductId: promotion.productId,
        isActive: next
      })
    });
    if (!response.ok) {
      setPromotions((current) =>
        current.map((item) => (item.id === promotion.id ? { ...item, isActive: !next } : item))
      );
      toastError("No fue posible actualizar la promoción");
      return;
    }
    toastSuccess(next ? `"${promotion.title}" activada.` : `"${promotion.title}" pausada.`);
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) return;
    const value = Number(form.discountValue);
    if (!Number.isFinite(value) || value <= 0) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/promotions?pin=${encodeURIComponent(pin)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          discountType: form.discountType,
          discountValue: value,
          targetProductId: form.targetProductId || null,
          isActive: form.isActive
        })
      });
      if (!response.ok) {
        toastError("No fue posible crear la promoción");
        return;
      }
      toastSuccess(`Promoción "${form.title.trim()}" creada.`);
      setForm({
        title: "",
        discountType: "fixed",
        discountValue: "20",
        targetProductId: "",
        isActive: true
      });
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function confirmRemove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/admin/promotions?pin=${encodeURIComponent(pin)}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: deleting.id })
      });
      if (!response.ok) {
        toastError("No fue posible eliminar la promoción");
        return;
      }
      setPromotions((current) => current.filter((item) => item.id !== deleting.id));
      toastSuccess(`Promoción "${deleting.title}" eliminada.`);
      setDeleting(null);
    } finally {
      setDeleteBusy(false);
    }
  }

  const productById = new Map(products.map((product) => [product.id, product]));
  const productBySlug = new Map(products.map((product) => [product.slug, product]));

  const selectedProduct = form.targetProductId
    ? productById.get(form.targetProductId)
    : undefined;
  const numericDiscount = Number(form.discountValue) || 0;
  const estimatedFinalPrice =
    selectedProduct && numericDiscount > 0
      ? promoPrice(selectedProduct, form.discountType, numericDiscount)
      : null;

  const activeCount = promotions.filter((p) => p.isActive).length;
  const inactiveCount = promotions.length - activeCount;
  const visiblePromotions = promotions.filter((p) => {
    if (filter === "active") return p.isActive;
    if (filter === "inactive") return !p.isActive;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
            Ofertas y descuentos
          </p>
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Promociones
          </h2>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Enciende o apaga ofertas en un toque. Se reflejan al instante en el menú público.
          </p>
        </div>
        <button
          type="button"
          className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--paper)] px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-xs ring-1 ring-black/[0.07] transition active:opacity-80 dark:bg-neutral-900 dark:text-neutral-100 dark:ring-white/10"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Actualizar
        </button>
      </div>

      {/* Create promotion */}
      <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
        <h3 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold">
          <BadgePercent size={20} className="text-[var(--terracotta)] dark:text-[var(--gold)]" />
          Nueva promoción
        </h3>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => void create(e)}>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Título
            </span>
            <input
              className="min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base text-[var(--ink)] placeholder:text-neutral-400 outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
              placeholder="Ej. Jueves de Tacos Dorados"
              value={form.title}
              maxLength={120}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Tipo de descuento
            </span>
            <select
              className="min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base font-medium text-[var(--ink)] outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
              value={form.discountType}
              onChange={(event) =>
                setForm({ ...form, discountType: event.target.value as "percent" | "fixed" })
              }
            >
              <option value="fixed" className="bg-[var(--paper)] text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100">
                Descuento fijo (ej. $15 menos)
              </option>
              <option value="percent" className="bg-[var(--paper)] text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100">
                Porcentaje (ej. 20%)
              </option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              {form.discountType === "percent" ? "Porcentaje (%)" : "Descuento ($)"}
            </span>
            <input
              type="number"
              min={1}
              step={1}
              inputMode="decimal"
              className="min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base text-[var(--ink)] outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
              value={form.discountValue}
              onChange={(event) => setForm({ ...form, discountValue: event.target.value })}
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
              Producto
            </span>
            <select
              className="min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base font-medium text-[var(--ink)] outline-none ring-1 ring-black/[0.08] focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm"
              value={form.targetProductId}
              onChange={(event) => setForm({ ...form, targetProductId: event.target.value })}
            >
              <option value="" className="bg-[var(--paper)] text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100">
                — Todos los productos (banner general) —
              </option>
              {products.map((product) => (
                <option
                  key={product.id}
                  value={product.id}
                  className="bg-[var(--paper)] text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
                >
                  {product.name} · {money(product.price)}
                </option>
              ))}
            </select>
          </label>

          {selectedProduct && estimatedFinalPrice !== null && (
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-emerald-500/10 px-4 py-3 text-sm ring-1 ring-emerald-500/25 sm:col-span-2">
              <span className="font-medium text-emerald-900 dark:text-emerald-200">
                Precio final estimado ({selectedProduct.name})
              </span>
              <span className="flex items-baseline gap-2 tabular-nums">
                <span className="text-xs text-neutral-500 line-through dark:text-neutral-400">
                  {money(selectedProduct.price)}
                </span>
                <strong className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {money(estimatedFinalPrice)}
                </strong>
              </span>
            </div>
          )}

          <div className="flex items-center justify-between rounded-2xl bg-black/[0.035] px-4 py-3 dark:bg-white/[0.05] sm:col-span-2">
            <span className="text-sm font-semibold">Activa desde que se crea</span>
            <Switch
              checked={form.isActive}
              onCheckedChange={(checked) => setForm({ ...form, isActive: checked })}
              aria-label="Activa desde que se crea"
            />
          </div>

          <button
            type="submit"
            className="focus-ring mt-1 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-5 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-40 dark:bg-white dark:text-neutral-950 sm:col-span-2"
            disabled={saving || !form.title.trim() || !(Number(form.discountValue) > 0)}
          >
            <Plus size={15} />
            {saving ? "Guardando…" : "Crear promoción"}
          </button>
        </form>
      </section>

      {/* Existing promotions */}
      <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-semibold">Promociones existentes</h3>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { key: "all", label: `Todas (${promotions.length})` },
                { key: "active", label: `Activas (${activeCount})` },
                { key: "inactive", label: `Inactivas (${inactiveCount})` }
              ] as Array<{ key: PromoFilter; label: string }>
            ).map((pill) => {
              const active = filter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setFilter(pill.key)}
                  className={`focus-ring shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:opacity-80 ${
                    active
                      ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                      : "bg-black/[0.05] text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300"
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Cargando promociones…
          </p>
        ) : visiblePromotions.length === 0 ? (
          <div className="rounded-2xl bg-black/[0.03] px-4 py-10 text-center dark:bg-white/[0.04]">
            <p className="font-display text-xl font-semibold">
              {promotions.length === 0
                ? "Aún no hay promociones"
                : "Sin promociones en este filtro"}
            </p>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {promotions.length === 0
                ? "Crea la primera arriba y aparecerá en el menú público con su badge de ¡PROMO!."
                : "Prueba seleccionando otro estado arriba."}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {visiblePromotions.map((promotion) => {
              const product =
                (promotion.productId ? productById.get(promotion.productId) : undefined) ??
                (promotion.productSlug
                  ? productById.get(promotion.productSlug) ??
                    productBySlug.get(promotion.productSlug)
                  : undefined);
              const base = product?.price ?? 0;
              const finalPrice = product
                ? promoPrice(product, promotion.discountType, promotion.discountValue)
                : null;
              return (
                <li
                  key={promotion.id}
                  className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 ring-1 transition ${
                    promotion.isActive
                      ? "bg-emerald-500/[0.07] ring-emerald-500/25 dark:bg-emerald-500/10 dark:ring-emerald-400/25"
                      : "bg-black/[0.03] opacity-75 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10"
                  }`}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                    <Tag size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-semibold leading-tight">
                      {promotion.title}
                    </p>
                    <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
                      {promotion.productSlug || promotion.productId
                        ? product
                          ? `${product.name} · ${money(base)} → ${money(finalPrice ?? base)}`
                          : promotion.productSlug
                        : "Todos los productos"}
                      {promotion.discountType === "percent"
                        ? ` · −${promotion.discountValue}%`
                        : ` · −${money(promotion.discountValue)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={promotion.isActive}
                      onCheckedChange={() => void toggle(promotion)}
                      aria-label={`Activar ${promotion.title}`}
                    />
                    <button
                      type="button"
                      className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-black/[0.05] text-neutral-600 transition active:opacity-80 hover:bg-red-500/12 hover:text-red-600 dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:text-red-400"
                      aria-label={`Eliminar ${promotion.title}`}
                      onClick={() => setDeleting(promotion)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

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
            ¿Eliminar &ldquo;{deleting?.title}&rdquo;?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Esta promoción dejará de mostrarse en el menú de inmediato.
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
              onClick={() => void confirmRemove()}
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
