"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  BadgePercent,
  Banknote,
  BarChart3,
  CalendarDays,
  Check,
  CircleDollarSign,
  CircleHelp,
  Clock3,
  Coffee,
  Copy,
  CreditCard,
  FileDown,
  LayoutGrid,
  LogOut,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings2,
  Star,
  Trash2,
  TrendingUp,
  UtensilsCrossed,
  X
} from "lucide-react";
import { AdminOverview } from "@/components/admin-overview";
import { Brand } from "@/components/brand";
import { DrinksAdmin } from "@/components/drinks-admin";
import { ProductImage } from "@/components/product-image";
import { PromosAdmin } from "@/components/promos-admin";
import { TablesAdmin } from "@/components/tables-admin";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toastError, toastSuccess } from "@/components/ui/toast";
import { categories, money, products as seedProducts } from "@/lib/menu";
import { connectOrderChannel } from "@/lib/order-store";
import { getSalesRange, type SalesPeriod } from "@/lib/sales-range";
import type { DailyMenuConfig, DailyMenuDrink, Product, SalesReport } from "@/lib/types";

/* Estilos compartidos estilo Apple + Pixel para el panel de administración */
const BTN_PRIMARY =
  "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-opacity duration-150 hover:bg-neutral-800 active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200";
const BTN_SECONDARY =
  "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--paper)] px-5 py-2.5 text-xs font-semibold text-[var(--ink)] shadow-xs ring-1 ring-black/[0.08] transition-opacity duration-150 hover:bg-black/[0.03] active:opacity-80 disabled:opacity-50 dark:bg-neutral-900 dark:text-neutral-200 dark:ring-white/10 dark:hover:bg-neutral-800";
const BTN_ICON =
  "focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/[0.05] text-neutral-600 transition-colors active:opacity-80 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:bg-white/[0.14]";
const BTN_ICON_DANGER =
  "focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/[0.05] text-neutral-600 transition-colors active:opacity-80 hover:bg-red-500/12 hover:text-red-600 dark:bg-white/[0.08] dark:text-neutral-300 dark:hover:bg-red-950/40 dark:hover:text-red-400";
const TIME_INPUT =
  "focus-ring h-11 rounded-2xl bg-black/[0.04] px-3 text-base font-medium tabular-nums text-[var(--ink)] ring-1 ring-black/[0.08] outline-none focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm";
const ADMIN_INPUT =
  "min-h-11 w-full rounded-2xl bg-black/[0.04] px-3.5 py-2 text-base text-[var(--ink)] placeholder:text-neutral-400 ring-1 ring-black/[0.08] outline-none focus:ring-2 focus:ring-neutral-900 dark:bg-white/[0.06] dark:text-neutral-100 dark:ring-white/10 dark:focus:ring-white sm:text-sm";

const helpSections = [
  { icon: Activity, title: "Resumen", text: "Ventas de hoy, mix de pago efectivo/tarjeta, cuentas abiertas y atajos." },
  { icon: LayoutGrid, title: "Mesas", text: "Mapa en vivo, detalle por comensal, división y cobro/reinicio de cuentas + QR." },
  { icon: Coffee, title: "Carta (Platillos, Horarios, Extras, Bebidas)", text: "Edita precios al instante, duplica platillos, reactiva agotados y gestiona horarios." },
  { icon: UtensilsCrossed, title: "Comida corrida", text: "Configura el menú del día, horarios, entradas, guarniciones y bebidas." },
  { icon: BadgePercent, title: "Promos", text: "Enciende ofertas por platillo o banner general con vista previa del precio." },
  { icon: BarChart3, title: "Caja", text: "Corte por periodo, entradas/salidas manuales, filtros de pago y exportación CSV/PDF." }
];

type CatalogSection = "menu" | "schedule" | "breakfast" | "drinks";

export function AdminPanel() {
  const [pin, setPin] = useState("");
  const [ready, setReady] = useState(false);
  const [checkingSavedPin, setCheckingSavedPin] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState("overview");
  const [catalogSection, setCatalogSection] = useState<CatalogSection>("menu");
  const [products, setProducts] = useState<Product[]>(seedProducts);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteProductBusy, setDeleteProductBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const channelRef = useRef<ReturnType<typeof connectOrderChannel> | null>(null);

  useEffect(() => {
    let active = true;
    const savedPin = sessionStorage.getItem("orquideas-admin-pin");
    if (!savedPin) return;

    const verifySaved = async () => {
      setCheckingSavedPin(true);
      try {
        const res = await fetch(
          `/api/admin/daily-menu?pin=${encodeURIComponent(savedPin)}`,
          { cache: "no-store" }
        );
        if (!active) return;
        if (res.ok) {
          setPin(savedPin);
          setReady(true);
        } else {
          sessionStorage.removeItem("orquideas-admin-pin");
        }
      } catch {
        // Keep login visible if network check fails
      } finally {
        if (active) setCheckingSavedPin(false);
      }
    };

    const timer = window.setTimeout(() => void verifySaved(), 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const loadProducts = useCallback(async (enteredPin: string) => {
    const response = await fetch(
      `/api/admin/products?pin=${encodeURIComponent(enteredPin)}`,
      { cache: "no-store" }
    );
    if (!response.ok) return;
    const rows = (await response.json()) as Product[];
    if (rows.length) setProducts(rows);
  }, []);

  useEffect(() => {
    if (!ready || !pin) return;
    const initialTimer = window.setTimeout(() => void loadProducts(pin), 0);
    const timer = window.setInterval(() => void loadProducts(pin), 15000);
    channelRef.current = connectOrderChannel(({ type, product }) => {
      if (type === "database_change") {
        void loadProducts(pin);
        return;
      }
      if (!product) return;
      if (type === "menu-delete") {
        setProducts((current) => current.filter((item) => item.id !== product.id));
        return;
      }
      if (type !== "menu") return;
      setProducts((current) => [
        product,
        ...current.filter((item) => item.id !== product.id)
      ]);
    });
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      channelRef.current?.close();
    };
  }, [loadProducts, pin, ready]);

  async function login(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) {
      setLoginError("Ingresa el PIN de administración.");
      return;
    }
    setLoginBusy(true);
    setLoginError("");
    try {
      const response = await fetch(
        `/api/admin/daily-menu?pin=${encodeURIComponent(cleaned)}`,
        { cache: "no-store" }
      );
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setLoginError(payload?.error || "PIN incorrecto. Verifica e intenta de nuevo.");
        return;
      }
      sessionStorage.setItem("orquideas-admin-pin", cleaned);
      setPin(cleaned);
      setReady(true);
      await loadProducts(cleaned);
    } catch {
      setLoginError("No fue posible validar el PIN. Revisa tu conexión.");
    } finally {
      setLoginBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("orquideas-admin-pin");
    channelRef.current?.close();
    channelRef.current = null;
    setPin("");
    setLoginError("");
    setReady(false);
  }

  async function saveProduct(product: Product) {
    const response = await fetch("/api/admin/products", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pin, product })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      toastError(payload?.error || "No fue posible guardar el producto");
      throw new Error("save_product_failed");
    }
    const saved = payload as Product;
    setProducts((current) => {
      const exists = current.some((item) => item.id === saved.id);
      return exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...current];
    });
    await channelRef.current?.send({ type: "menu", product: saved });
    toastSuccess(`"${saved.name}" guardado.`);
    return saved;
  }

  async function saveProductInPlace(product: Product) {
    const response = await fetch("/api/admin/products", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pin, product })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      toastError(payload?.error || "No fue posible guardar el producto");
      return;
    }
    const saved = payload as Product;
    setProducts((current) =>
      current.map((item) => (item.id === saved.id ? saved : item))
    );
    await channelRef.current?.send({ type: "menu", product: saved });
  }

  async function bulkSchedule(
    category: string,
    from: string | undefined,
    until: string | undefined
  ) {
    const targets = products.filter((p) => p.category === category);
    const results = new Map<string, Product>();
    for (const p of targets) {
      const response = await fetch("/api/admin/products", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          product: { ...p, availableFrom: from, availableUntil: until }
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || `No fue posible guardar "${p.name}"`);
        return;
      }
      results.set(p.id, payload as Product);
      await channelRef.current?.send({ type: "menu", product: payload as Product });
    }
    setProducts((current) =>
      current.map((item) => results.get(item.id) ?? item)
    );
    toastSuccess(`Horario aplicado a ${category}.`);
  }

  async function reactivateAllSoldOut() {
    const targets = products.filter((p) => p.soldOut);
    if (!targets.length) return;
    const results = new Map<string, Product>();
    for (const p of targets) {
      const response = await fetch("/api/admin/products", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          product: { ...p, soldOut: false }
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || `No fue posible reactivar "${p.name}"`);
        break;
      }
      results.set(p.id, payload as Product);
      await channelRef.current?.send({ type: "menu", product: payload as Product });
    }
    if (results.size > 0) {
      setProducts((current) =>
        current.map((item) => results.get(item.id) ?? item)
      );
      toastSuccess(`${results.size} platillo(s) marcados como disponibles.`);
    }
  }

  async function confirmDeleteProduct() {
    if (!deletingProduct) return;
    setDeleteProductBusy(true);
    try {
      const response = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, productId: deletingProduct.id })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || "No fue posible borrar el producto");
        return;
      }
      setProducts((current) => current.filter((item) => item.id !== deletingProduct.id));
      await channelRef.current?.send({ type: "menu-delete", product: deletingProduct });
      toastSuccess(`"${deletingProduct.name}" eliminado del menú.`);
      setDeletingProduct(null);
    } finally {
      setDeleteProductBusy(false);
    }
  }

  function persist(next: Product[]) {
    const changed = next.find((item) => {
      const current = products.find((product) => product.id === item.id);
      return !current || JSON.stringify(current) !== JSON.stringify(item);
    });
    if (changed) void saveProduct(changed);
  }

  if (!ready) {
    return (
      <main className="grid min-h-screen place-items-center bg-[var(--cream)] px-5 py-8 dark:bg-neutral-950">
        <form
          className="w-full max-w-sm rounded-[2rem] bg-[var(--paper)] p-7 shadow-xl ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10"
          onSubmit={(e) => void login(e)}
        >
          <div className="flex items-center justify-between gap-2">
            <Brand />
            <ThemeToggle />
          </div>

          <div className="mt-7 grid h-14 w-14 place-items-center rounded-2xl bg-neutral-950 text-[var(--gold)] shadow-sm dark:bg-white dark:text-neutral-950">
            <Settings2 size={26} />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold tracking-[-0.02em]">
            Administración
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500 dark:text-neutral-400">
            Acceso exclusivo de gerencia. Configura el menú, mesas y corte de caja.
          </p>

          {checkingSavedPin && (
            <p className="mt-4 rounded-2xl bg-black/[0.04] px-3.5 py-2.5 text-xs font-semibold text-neutral-600 dark:bg-white/[0.06] dark:text-neutral-300">
              Verificando sesión guardada…
            </p>
          )}

          <label className="mt-5 block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            PIN de administrador
            <input
              className="mt-2 h-14 w-full rounded-2xl bg-black/[0.04] px-4 text-xl tracking-[0.3em] text-[var(--ink)] ring-1 ring-black/[0.08] outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-neutral-950 dark:bg-white/[0.06] dark:text-white dark:ring-white/10 dark:placeholder:text-neutral-600 dark:focus:ring-white"
              type="password"
              inputMode="numeric"
              placeholder="••••"
              autoComplete="current-password"
              value={pin}
              onChange={(event) => {
                setPin(event.target.value);
                if (loginError) setLoginError("");
              }}
            />
          </label>

          {loginError && (
            <p
              role="alert"
              className="mt-3 rounded-2xl bg-red-500/12 px-3.5 py-2.5 text-xs font-semibold text-red-700 ring-1 ring-red-500/25 dark:text-red-300"
            >
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={loginBusy || checkingSavedPin}
            className="focus-ring mt-5 h-13 w-full rounded-full bg-neutral-950 py-3 text-sm font-semibold text-white shadow-sm transition-opacity duration-150 active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
          >
            {loginBusy ? "Verificando…" : "Entrar al panel"}
          </button>
        </form>
      </main>
    );
  }

  const nav = [
    ["overview", "Resumen", Activity],
    ["tables", "Mesas", LayoutGrid],
    ["catalog", "Carta", Coffee],
    ["daily", "Corrida", UtensilsCrossed],
    ["promos", "Promos", BadgePercent],
    ["sales", "Caja", BarChart3]
  ] as const;

  const catalogPills: Array<{ key: CatalogSection; label: string }> = [
    { key: "menu", label: `Platillos (${products.length})` },
    { key: "schedule", label: "Horarios" },
    { key: "breakfast", label: "Extras" },
    { key: "drinks", label: "Bebidas" }
  ];

  return (
    <main className="min-h-screen bg-[var(--cream)] dark:bg-neutral-950">
      <header className="sticky top-0 z-30 border-b border-black/[0.07] bg-[var(--paper)]/90 px-4 py-3.5 backdrop-blur-xl dark:border-white/10 dark:bg-neutral-950/90 md:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <Brand compact />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Abrir ayuda"
              className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-2 text-xs font-semibold text-neutral-600 transition-opacity active:opacity-80 hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-neutral-200"
            >
              <CircleHelp size={16} />
              <span className="hidden sm:inline">Ayuda</span>
            </button>
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              aria-label="Cerrar sesión de administrador"
              className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-black/[0.04] px-3 py-2 text-xs font-semibold text-neutral-700 transition-opacity active:opacity-80 hover:bg-red-500/12 hover:text-red-600 dark:bg-white/[0.08] dark:text-neutral-200 dark:hover:text-red-400"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pb-24 pt-4 md:px-6 md:pb-10 md:pt-5">
        <Tabs value={tab} onValueChange={setTab} className="gap-0">
          {/* Navegación superior en tablet/escritorio */}
          <div className="hidden md:sticky md:top-[69px] md:z-20 md:-mx-6 md:block md:bg-[var(--cream)]/90 md:px-6 md:py-2 md:backdrop-blur-xl dark:md:bg-neutral-950/90">
            <TabsList className="flex w-full gap-1 rounded-2xl bg-black/[0.05] p-1 dark:bg-neutral-900">
              {nav.map(([id, label, Icon]) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-neutral-500 transition-all data-active:bg-[var(--paper)] data-active:text-[var(--ink)] data-active:shadow-xs dark:text-neutral-400 dark:data-active:bg-neutral-800 dark:data-active:text-white"
                >
                  <Icon size={17} /> {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <section className="mt-2 md:mt-5">
            <TabsContent value="overview">
              <AdminOverview
                pin={pin}
                productCount={products.length}
                soldOutCount={products.filter((p) => p.soldOut).length}
                onNavigateTab={setTab}
              />
            </TabsContent>

            <TabsContent value="tables">
              <TablesAdmin pin={pin} />
            </TabsContent>

            <TabsContent value="catalog">
              <div className="space-y-5">
                <div className="flex gap-1.5 overflow-x-auto rounded-2xl bg-black/[0.05] p-1.5 dark:bg-neutral-900 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {catalogPills.map((item) => {
                    const active = catalogSection === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setCatalogSection(item.key)}
                        className={`focus-ring min-h-10 flex-1 shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition active:opacity-80 sm:text-sm ${
                          active
                            ? "bg-[var(--paper)] text-[var(--ink)] shadow-xs dark:bg-neutral-800 dark:text-white"
                            : "text-neutral-500 dark:text-neutral-400"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {catalogSection === "menu" && (
                  <MenuAdmin
                    products={products}
                    onEdit={setEditing}
                    onDuplicate={(product) =>
                      setEditing({
                        ...product,
                        id: `new-${Date.now()}`,
                        slug: `new-${Date.now()}`,
                        name: `${product.name} (copia)`
                      })
                    }
                    onChange={persist}
                    onSaveProduct={saveProduct}
                    onReactivateSoldOut={reactivateAllSoldOut}
                    onDelete={(product) => setDeletingProduct(product)}
                    onCreate={() =>
                      setEditing({
                        id: `new-${Date.now()}`,
                        slug: `new-${Date.now()}`,
                        name: "",
                        description: "",
                        price: 0,
                        category: "Desayunos",
                        image: "/menu/imperio/chilaquiles-sencillos.jpg"
                      })
                    }
                  />
                )}

                {catalogSection === "schedule" && (
                  <ScheduleAdmin
                    products={products}
                    onSave={saveProductInPlace}
                    onApplyCategory={(category, from, until) =>
                      bulkSchedule(category, from, until)
                    }
                  />
                )}

                {catalogSection === "breakfast" && <BreakfastAdmin pin={pin} />}

                {catalogSection === "drinks" && <DrinksAdmin pin={pin} />}
              </div>
            </TabsContent>

            <TabsContent value="daily">
              <DailyAdmin pin={pin} />
            </TabsContent>

            <TabsContent value="promos">
              <PromosAdmin pin={pin} />
            </TabsContent>

            <TabsContent value="sales">
              <SalesAdmin pin={pin} />
            </TabsContent>
          </section>
        </Tabs>
      </div>

      {/* Barra de navegación inferior móvil (Apple + Pixel Bottom Bar) */}
      <nav
        aria-label="Navegación de administración"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.08] bg-[var(--paper)]/92 px-1.5 pb-[calc(env(safe-area-inset-bottom)+0.35rem)] pt-1.5 backdrop-blur-xl dark:border-white/10 dark:bg-neutral-950/92 md:hidden"
      >
        <div className="grid grid-cols-6 gap-1">
          {nav.map(([id, label, Icon]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`focus-ring flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[10px] font-semibold leading-tight transition active:opacity-80 ${
                  active
                    ? "bg-black/[0.07] text-[var(--ink)] dark:bg-white/[0.12] dark:text-white"
                    : "text-neutral-500 dark:text-neutral-400"
                }`}
              >
                <Icon size={17} />
                <span className="max-w-full truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {editing && (
        <EditProduct
          product={editing}
          onClose={() => setEditing(null)}
          onSave={(product) => {
            void saveProduct(product).then(() => setEditing(null)).catch(() => {});
          }}
        />
      )}

      {/* Confirmación de borrado de platillo */}
      <Dialog
        open={Boolean(deletingProduct)}
        onOpenChange={(open) => {
          if (!open && !deleteProductBusy) setDeletingProduct(null);
        }}
      >
        <DialogContent
          initialFocus={false}
          showCloseButton={false}
          overlayClassName="bg-black/45 backdrop-blur-[4px]"
          className="rounded-3xl bg-[var(--paper)] p-6 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
        >
          <DialogTitle className="font-display text-xl font-semibold">
            ¿Quitar &ldquo;{deletingProduct?.name}&rdquo; del menú?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Sus ventas anteriores se conservarán en el historial y corte de caja.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={deleteProductBusy}
              onClick={() => setDeletingProduct(null)}
              className="focus-ring min-h-11 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-50 dark:bg-white/10 dark:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleteProductBusy}
              onClick={() => void confirmDeleteProduct()}
              className="focus-ring min-h-11 rounded-full bg-red-600 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50"
            >
              {deleteProductBusy ? "Quitando…" : "Sí, quitar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Guía de ayuda (onboarding) */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent
          variant="sheet"
          className="max-h-[85vh] overflow-y-auto bg-[var(--paper)] p-6 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100 sm:max-w-md"
        >
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-semibold">
            <CircleHelp size={20} />
            Guía rápida del panel
          </DialogTitle>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Un vistazo simple a cada sección y a lo que más se usa en el día a día.
          </p>

          <div className="mt-4 space-y-4">
            {helpSections.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-black/[0.05] text-[var(--ink)] dark:bg-white/[0.08] dark:text-neutral-200">
                  <Icon size={17} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-2xl bg-black/[0.04] p-4 dark:bg-white/[0.05]">
            <p className="text-sm font-semibold">Los 3 pasos más comunes</p>
            <ol className="mt-2 list-inside list-decimal space-y-1.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
              <li>
                <span className="font-semibold text-[var(--ink)]">Poner horario:</span> entra a Carta → Horarios, elige la categoría y toca Aplicar.
              </li>
              <li>
                <span className="font-semibold text-[var(--ink)]">Crear promo:</span> entra a Promos, elige el platillo y revisa el precio final estimado.
              </li>
              <li>
                <span className="font-semibold text-[var(--ink)]">Cobrar o liberar mesa:</span> entra a Mesas → Ver cuenta para dividir o reiniciar a $0.
              </li>
            </ol>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="focus-ring min-h-11 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-semibold text-white transition active:opacity-80 dark:bg-white dark:text-neutral-950"
            >
              Entendido
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function MenuAdmin({
  products,
  onEdit,
  onDuplicate,
  onChange,
  onSaveProduct,
  onReactivateSoldOut,
  onDelete,
  onCreate
}: {
  products: Product[];
  onEdit: (product: Product) => void;
  onDuplicate: (product: Product) => void;
  onChange: (products: Product[]) => void;
  onSaveProduct: (product: Product) => Promise<Product>;
  onReactivateSoldOut: () => Promise<void>;
  onDelete: (product: Product) => void;
  onCreate: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "available" | "soldOut" | "popular">("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("Todas");
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [reactivating, setReactivating] = useState(false);

  const categoryList = (() => {
    const known = categories.filter((c) => c !== "Todas");
    const extras = products
      .map((p) => p.category)
      .filter((c) => c && !known.includes(c));
    return ["Todas", ...known, ...Array.from(new Set(extras))];
  })();

  const filtered = products.filter((p) => {
    if (selectedCategory !== "Todas" && p.category !== selectedCategory) return false;
    if (filter === "available" && p.soldOut) return false;
    if (filter === "soldOut" && !p.soldOut) return false;
    if (filter === "popular" && !p.popular) return false;
    const q = search.trim().toLocaleLowerCase("es");
    if (q) {
      return `${p.name} ${p.category} ${p.description}`.toLocaleLowerCase("es").includes(q);
    }
    return true;
  });

  const soldOutTotal = products.filter((p) => p.soldOut).length;

  async function saveInlinePrice(product: Product) {
    const nextPrice = Number(priceDraft);
    if (!Number.isFinite(nextPrice) || nextPrice < 0) return;
    setSavingId(product.id);
    try {
      await onSaveProduct({ ...product, price: nextPrice });
      setEditingPriceId(null);
    } finally {
      setSavingId(null);
    }
  }

  async function togglePopular(product: Product) {
    setSavingId(product.id);
    try {
      await onSaveProduct({ ...product, popular: !product.popular });
    } finally {
      setSavingId(null);
    }
  }

  async function handleReactivateAll() {
    setReactivating(true);
    try {
      await onReactivateSoldOut();
    } finally {
      setReactivating(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">Menú fijo</p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Platillos
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Este es el mismo menú que ven las mesas. Edita precios o disponibilidad al toque.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {soldOutTotal > 0 && (
            <button
              type="button"
              disabled={reactivating}
              onClick={() => void handleReactivateAll()}
              className={BTN_SECONDARY}
            >
              <Check size={15} />
              {reactivating ? "Reactivando…" : `Reactivar agotados (${soldOutTotal})`}
            </button>
          )}
          <button type="button" className={BTN_PRIMARY} onClick={onCreate}>
            <Plus size={16} /> Nuevo producto
          </button>
        </div>
      </div>

      {/* Buscador + Filtros de estado */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex min-h-11 flex-1 items-center gap-2.5 rounded-full bg-[var(--paper)] px-4 py-2 ring-1 ring-black/[0.07] dark:bg-neutral-900 dark:ring-white/10 sm:max-w-sm">
          <Search size={16} className="shrink-0 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar platillo o categoría…"
            className="w-full bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-neutral-400 sm:text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpiar búsqueda"
              className="rounded-full p-1 text-neutral-400 hover:text-[var(--ink)]"
            >
              <X size={14} />
            </button>
          )}
        </label>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {([
            ["all", `Todos (${products.length})`],
            ["available", `Disponibles (${products.length - soldOutTotal})`],
            ["soldOut", `Agotados (${soldOutTotal})`],
            ["popular", "Populares"]
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`focus-ring shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition active:opacity-80 ${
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

      {/* Chips de categoría horizontales */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {categoryList.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`focus-ring shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:opacity-80 ${
                active
                  ? "bg-[var(--terracotta)] text-white dark:bg-[var(--gold)] dark:text-neutral-950"
                  : "bg-black/[0.04] text-neutral-600 dark:bg-white/[0.06] dark:text-neutral-300"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((product) => {
          const isEditingPrice = editingPriceId === product.id;
          return (
            <article
              key={product.id}
              className={`relative flex gap-3.5 rounded-[1.5rem] bg-[var(--paper)] p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 transition dark:bg-neutral-900 ${
                product.soldOut
                  ? "opacity-80 ring-red-500/30 dark:ring-red-400/25"
                  : "ring-black/[0.06] dark:ring-white/10"
              }`}
            >
              <ProductImage
                src={product.image}
                alt=""
                className="h-24 w-24 shrink-0 rounded-2xl"
              />
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <h2 className="truncate font-semibold text-[var(--ink)]">
                      {product.name || "Producto nuevo"}
                    </h2>
                    {product.soldOut && (
                      <span className="shrink-0 rounded-full bg-red-500/12 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                        Agotado
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                    {product.category}
                  </p>

                  {isEditingPrice ? (
                    <div className="mt-2 flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        inputMode="decimal"
                        aria-label={`Precio de ${product.name}`}
                        value={priceDraft}
                        onChange={(e) => setPriceDraft(e.target.value)}
                        className="h-9 w-24 rounded-xl bg-black/[0.05] px-2.5 text-base font-bold tabular-nums text-[var(--ink)] ring-1 ring-black/10 outline-none dark:bg-white/[0.08] dark:text-white dark:ring-white/15 sm:text-sm"
                      />
                      <button
                        type="button"
                        disabled={savingId === product.id}
                        onClick={() => void saveInlinePrice(product)}
                        aria-label="Guardar precio"
                        className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white transition active:opacity-80 disabled:opacity-50"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPriceId(null)}
                        aria-label="Cancelar edición de precio"
                        className={BTN_ICON}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPriceId(product.id);
                        setPriceDraft(String(product.price));
                      }}
                      title="Editar precio rápido"
                      className="focus-ring mt-1.5 inline-flex items-center gap-1 rounded-full bg-black/[0.045] px-2.5 py-1 text-sm font-bold tabular-nums text-[var(--ink)] transition active:opacity-80 dark:bg-white/[0.07]"
                    >
                      {money(product.price)}
                      <Pencil size={11} className="text-neutral-400" />
                    </button>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={savingId === product.id}
                      onClick={() => void togglePopular(product)}
                      aria-label={product.popular ? "Quitar de populares" : "Marcar como popular"}
                      title={product.popular ? "Popular activo" : "Marcar popular"}
                      className={`focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:opacity-80 ${
                        product.popular
                          ? "bg-amber-500/18 text-amber-600 dark:text-amber-300"
                          : "bg-black/[0.05] text-neutral-400 dark:bg-white/[0.08]"
                      }`}
                    >
                      <Star size={14} fill={product.popular ? "currentColor" : "none"} />
                    </button>
                    <button
                      type="button"
                      className={BTN_ICON}
                      aria-label={`Duplicar ${product.name}`}
                      title="Duplicar platillo"
                      onClick={() => onDuplicate(product)}
                    >
                      <Copy size={14} />
                    </button>
                    <button
                      type="button"
                      className={BTN_ICON}
                      aria-label={`Editar ${product.name}`}
                      onClick={() => onEdit(product)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className={BTN_ICON_DANGER}
                      aria-label={`Borrar ${product.name}`}
                      onClick={() => onDelete(product)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <Switch
                    checked={!product.soldOut}
                    aria-label={product.soldOut ? "Marcar disponible" : "Marcar agotado"}
                    onCheckedChange={(available) =>
                      onChange(
                        products.map((item) =>
                          item.id === product.id ? { ...item, soldOut: !available } : item
                        )
                      )
                    }
                  />
                </div>
              </div>
            </article>
          );
        })}
        {filtered.length === 0 && (
          <p className="col-span-full rounded-2xl bg-[var(--paper)] py-10 text-center text-sm text-neutral-500 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:text-neutral-400 dark:ring-white/10">
            No hay platillos que coincidan con ese filtro.
          </p>
        )}
      </div>
    </div>
  );
}

function ScheduleAdmin({
  products,
  onSave,
  onApplyCategory
}: {
  products: Product[];
  onSave: (product: Product) => Promise<void>;
  onApplyCategory: (
    category: string,
    from: string | undefined,
    until: string | undefined
  ) => Promise<void>;
}) {
  const [drafts, setDrafts] = useState<Record<string, { from: string; until: string }>>(() => {
    const initial: Record<string, { from: string; until: string }> = {};
    for (const p of products) {
      initial[p.id] = { from: p.availableFrom || "", until: p.availableUntil || "" };
    }
    return initial;
  });
  const [bulk, setBulk] = useState<Record<string, { from: string; until: string }>>({});

  useEffect(() => {
    const next: Record<string, { from: string; until: string }> = {};
    for (const p of products) {
      next[p.id] = { from: p.availableFrom || "", until: p.availableUntil || "" };
    }
    const id = setTimeout(() => setDrafts(next), 0);
    return () => clearTimeout(id);
  }, [products]);

  const groups = (() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      const key = p.category || "Sin categoría";
      const list = map.get(key);
      if (list) list.push(p);
      else map.set(key, [p]);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], "es"));
  })();

  function setProductDraft(id: string, patch: { from?: string; until?: string }) {
    const d = drafts[id] || { from: "", until: "" };
    const next = { from: patch.from ?? d.from, until: patch.until ?? d.until };
    setDrafts({ ...drafts, [id]: next });
    const product = products.find((p) => p.id === id);
    if (product) {
      void onSave({
        ...product,
        availableFrom: next.from || undefined,
        availableUntil: next.until || undefined
      });
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">Horarios</p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          Horarios del menú
        </h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          Define a qué hora se vende cada categoría. Aplica a todos los platillos o ajusta uno por separado.
        </p>
      </div>

      <div className="space-y-4">
        {groups.map(([category, items]) => {
          const b = bulk[category] || { from: "", until: "" };
          const customCount = items.filter((p) => {
            const d = drafts[p.id];
            return Boolean(d && d.from && d.until);
          }).length;
          return (
            <section
              key={category}
              className="overflow-hidden rounded-[1.75rem] bg-[var(--paper)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10"
            >
              <div className="flex items-center gap-3.5 border-b border-black/[0.06] p-5 dark:border-white/[0.08]">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <Clock3 size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl font-semibold">{category}</h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {items.length} {items.length === 1 ? "producto" : "productos"}
                    {customCount > 0 ? ` · ${customCount} con horario propio` : ""}
                  </p>
                </div>
              </div>

              <div className="border-b border-black/[0.06] bg-black/[0.02] p-5 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-sm">
                    <p className="text-sm font-semibold">Aplicar a toda la categoría</p>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      El horario se copia a todos los platillos de esta sección.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      className={`${TIME_INPUT} w-[8.25rem]`}
                      type="time"
                      aria-label={`${category} desde`}
                      value={b.from}
                      onChange={(event) =>
                        setBulk({ ...bulk, [category]: { ...b, from: event.target.value } })
                      }
                    />
                    <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                      a
                    </span>
                    <input
                      className={`${TIME_INPUT} w-[8.25rem]`}
                      type="time"
                      aria-label={`${category} hasta`}
                      value={b.until}
                      onChange={(event) =>
                        setBulk({ ...bulk, [category]: { ...b, until: event.target.value } })
                      }
                    />
                    <button
                      type="button"
                      className={BTN_PRIMARY}
                      onClick={() => {
                        void onApplyCategory(category, b.from || undefined, b.until || undefined);
                        setBulk({ ...bulk, [category]: { from: "", until: "" } });
                      }}
                    >
                      <Clock3 size={15} /> Aplicar
                    </button>
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      onClick={() => void onApplyCategory(category, undefined, undefined)}
                    >
                      Todo el día
                    </button>
                  </div>
                </div>
              </div>

              <ul className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {items.map((product) => {
                  const d = drafts[product.id] || { from: "", until: "" };
                  const hasRange = Boolean(d.from && d.until);
                  return (
                    <li
                      key={product.id}
                      className="flex flex-wrap items-center gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{product.name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs">
                          {hasRange ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-800 dark:text-amber-300">
                              <Clock3 size={11} /> {d.from} - {d.until}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                              <Check size={11} /> Todo el día
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          className={`${TIME_INPUT} w-[7.75rem]`}
                          type="time"
                          aria-label={`${product.name} desde`}
                          value={d.from}
                          onChange={(event) =>
                            setProductDraft(product.id, { from: event.target.value })
                          }
                        />
                        <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                          a
                        </span>
                        <input
                          className={`${TIME_INPUT} w-[7.75rem]`}
                          type="time"
                          aria-label={`${product.name} hasta`}
                          value={d.until}
                          onChange={(event) =>
                            setProductDraft(product.id, { until: event.target.value })
                          }
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function EditProduct({
  product,
  onClose,
  onSave
}: {
  product: Product;
  onClose: () => void;
  onSave: (product: Product) => void;
}) {
  const [draft, setDraft] = useState(product);
  const [showExtraEditor, setShowExtraEditor] = useState(false);
  const [extraName, setExtraName] = useState("");
  const [extraPrice, setExtraPrice] = useState("");

  function toggleExtra(extraNameValue: string) {
    const current = draft.extrasConfig ?? [];
    setDraft({
      ...draft,
      extrasConfig: current.map((e) =>
        e.name === extraNameValue ? { ...e, active: !e.active } : e
      )
    });
  }

  function addExtra() {
    const name = extraName.trim();
    if (!name) return;
    const price = Number(extraPrice);
    if (isNaN(price) || price < 0) return;
    const current = draft.extrasConfig ?? [];
    setDraft({
      ...draft,
      extrasConfig: [...current, { name, price, active: true }]
    });
    setExtraName("");
    setExtraPrice("");
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        variant="sheet"
        initialFocus={false}
        showCloseButton={false}
        overlayClassName="bg-black/45 backdrop-blur-[4px]"
        className="max-h-[90vh] overflow-y-auto bg-[var(--paper)] p-5 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100 sm:max-w-lg sm:p-7"
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <DialogTitle className="font-display text-2xl font-bold sm:text-3xl">
            {product.id.startsWith("new-") && !product.name ? "Nuevo platillo" : "Editar producto"}
          </DialogTitle>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-black/[0.06] text-neutral-600 transition active:opacity-80 dark:bg-white/10 dark:text-neutral-300"
          >
            <X size={16} />
          </button>
        </div>

        <form
          className="space-y-4 pt-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(draft);
          }}
        >
          {(
            [
              ["Nombre", "name"],
              ["Descripción", "description"],
              ["Imagen", "image"]
            ] as const
          ).map(([label, key]) => (
            <label className="block" key={key}>
              <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                {label}
              </span>
              <input
                className={ADMIN_INPUT}
                required
                value={String(draft[key] || "")}
                onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
              />
            </label>
          ))}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Precio ($)
              </span>
              <input
                className={ADMIN_INPUT}
                min="0"
                step="0.5"
                type="number"
                inputMode="decimal"
                value={draft.price}
                onChange={(event) => setDraft({ ...draft, price: Number(event.target.value) })}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                Categoría
              </span>
              <select
                className={ADMIN_INPUT}
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              >
                {categories.slice(1).map((category) => (
                  <option
                    key={category}
                    value={category}
                    className="bg-[var(--paper)] text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
                  >
                    {category}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-2xl bg-black/[0.035] px-3.5 py-2.5 dark:bg-white/[0.05]">
              <span className="text-xs font-semibold">Activo</span>
              <Switch
                checked={draft.active !== false}
                onCheckedChange={(checked) => setDraft({ ...draft, active: checked })}
                aria-label="Activo"
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-black/[0.035] px-3.5 py-2.5 dark:bg-white/[0.05]">
              <span className="text-xs font-semibold">Agotado</span>
              <Switch
                checked={draft.soldOut === true}
                onCheckedChange={(checked) => setDraft({ ...draft, soldOut: checked })}
                aria-label="Agotado"
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-black/[0.035] px-3.5 py-2.5 dark:bg-white/[0.05]">
              <span className="text-xs font-semibold">Popular</span>
              <Switch
                checked={draft.popular === true}
                onCheckedChange={(checked) => setDraft({ ...draft, popular: checked })}
                aria-label="Popular"
              />
            </div>
          </div>

          <section className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold">Horario de venta</h3>
              <button
                type="button"
                className="rounded-full bg-black/[0.06] px-3 py-1 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/10 dark:text-neutral-100"
                onClick={() =>
                  setDraft({ ...draft, availableFrom: undefined, availableUntil: undefined })
                }
              >
                Todo el día
              </button>
            </div>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              Vacío = disponible todo el día. Fuera de horario se oculta del menú.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Desde
                </span>
                <input
                  className={TIME_INPUT + " w-full"}
                  type="time"
                  value={draft.availableFrom || ""}
                  onChange={(event) =>
                    setDraft({ ...draft, availableFrom: event.target.value || undefined })
                  }
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Hasta
                </span>
                <input
                  className={TIME_INPUT + " w-full"}
                  type="time"
                  value={draft.availableUntil || ""}
                  onChange={(event) =>
                    setDraft({ ...draft, availableUntil: event.target.value || undefined })
                  }
                />
              </label>
            </div>
          </section>

          {draft.extrasConfig && draft.extrasConfig.length > 0 && (
            <section className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10">
              <h3 className="font-display text-base font-semibold">Extras disponibles</h3>
              <p className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
                Estos extras se ofrecen al cliente al agregar este producto.
              </p>
              <div className="grid gap-2">
                {(draft.extrasConfig || []).map((extra) => (
                  <div
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--paper)] px-3 py-2 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10"
                    key={extra.name}
                  >
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{extra.name}</span>
                    <span className="text-xs font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
                      {money(extra.price)}
                    </span>
                    <Switch
                      checked={extra.active !== false}
                      onCheckedChange={() => toggleExtra(extra.name)}
                      aria-label={`Extra ${extra.name}`}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}

          {showExtraEditor && (
            <section className="rounded-2xl bg-black/[0.035] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.05] dark:ring-white/10">
              <h3 className="mb-3 font-display text-base font-semibold">Agregar extra</h3>
              <div className="grid gap-2.5 sm:grid-cols-[1fr_110px_auto]">
                <input
                  className={ADMIN_INPUT}
                  placeholder="Nombre del extra"
                  maxLength={80}
                  value={extraName}
                  onChange={(event) => setExtraName(event.target.value)}
                />
                <input
                  className={ADMIN_INPUT}
                  placeholder="Precio"
                  min="0"
                  step="0.5"
                  type="number"
                  inputMode="decimal"
                  value={extraPrice}
                  onChange={(event) => setExtraPrice(event.target.value)}
                />
                <button
                  className="focus-ring min-h-11 rounded-2xl bg-neutral-950 px-4 text-sm font-semibold text-white transition active:opacity-80 disabled:opacity-40 dark:bg-white dark:text-neutral-950"
                  type="button"
                  disabled={!extraName.trim() || !Number(extraPrice)}
                  onClick={addExtra}
                >
                  +
                </button>
              </div>
            </section>
          )}

          {(draft.extrasConfig || []).length === 0 &&
            product.category !== "Bebidas" &&
            product.category !== "Comidas a la carta" && (
              <button
                className="focus-ring text-xs font-semibold text-[var(--terracotta)] hover:underline dark:text-[var(--gold)]"
                type="button"
                onClick={() => setShowExtraEditor(!showExtraEditor)}
              >
                {showExtraEditor ? "Cancelar extra" : "+ Agregar extras con costo"}
              </button>
            )}

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              className="focus-ring min-h-12 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 dark:bg-white/10 dark:text-white"
              type="button"
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="focus-ring flex min-h-12 items-center justify-center gap-2 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 dark:bg-white dark:text-neutral-950"
            >
              <Save size={16} /> Guardar
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const defaultDailyMenu: DailyMenuConfig = {
  active: true,
  availableToday: true,
  serviceDate: "",
  availableFrom: "13:00",
  availableUntil: "17:00",
  price: 75,
  courses: {
    Entrada: ["Consomé", "Sopa"],
    Guarnición: ["Arroz", "Pasta"],
    "Plato fuerte": ["Pechuga empanizada", "Enchiladas verdes"],
    Bebida: [
      { name: "Agua de fruta", active: true },
      { name: "Agua simple", active: true }
    ]
  },
  extras: []
};

const mexicoToday = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
};

function DailyAdmin({ pin }: { pin: string }) {
  const [draft, setDraft] = useState<DailyMenuConfig>({
    ...defaultDailyMenu,
    serviceDate: mexicoToday()
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch(`/api/admin/daily-menu?pin=${encodeURIComponent(pin)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("No fue posible cargar la comida corrida");
        return (await response.json()) as DailyMenuConfig;
      })
      .then((menu) => {
        if (active && menu) setDraft(menu);
      })
      .catch((error) => {
        if (active) {
          toastError(error instanceof Error ? error.message : "No fue posible cargar");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pin]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const publishingDraft = {
        ...draft,
        serviceDate: draft.serviceDate || mexicoToday(),
        courses: Object.fromEntries(
          Object.entries(draft.courses).map(([course, options]) => {
            if (course === "Bebida") {
              return [
                course,
                (options as DailyMenuDrink[])
                  .filter((drink) => drink.name.trim())
                  .map((drink) => ({ name: drink.name.trim(), active: drink.active !== false }))
              ];
            }
            return [
              course,
              (options as string[]).map((option) => option.trim()).filter(Boolean)
            ];
          })
        ),
        extras: (draft.extras || [])
          .map((extra) => ({
            name: extra.name.trim(),
            price: Number(extra.price),
            active: extra.active !== false
          }))
          .filter((extra) => extra.name)
      };
      const response = await fetch("/api/admin/daily-menu", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, ...publishingDraft })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || "No fue posible guardar la comida corrida");
        return;
      }
      const saved = payload as DailyMenuConfig;
      setDraft(saved);
      toastSuccess("Comida corrida guardada y publicada.");
      const channel = connectOrderChannel(() => {});
      await channel.send({ type: "daily-menu", dailyMenu: saved });
      channel.close();
    } finally {
      setSaving(false);
    }
  }

  function setCourseOption(course: string, index: number, value: string) {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        [course]: ((current.courses[course] as string[]) || []).map((option, optionIndex) =>
          optionIndex === index ? value : option
        )
      }
    }));
  }

  function addCourseOption(course: string) {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        [course]: [...((current.courses[course] as string[]) || []), ""]
      }
    }));
  }

  function removeCourseOption(course: string, index: number) {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        [course]: ((current.courses[course] as string[]) || []).filter(
          (_, optionIndex) => optionIndex !== index
        )
      }
    }));
  }

  function setDrinkOption(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        Bebida: ((current.courses.Bebida as DailyMenuDrink[]) || []).map((drink, drinkIndex) =>
          drinkIndex === index ? { ...drink, name: value } : drink
        )
      }
    }));
  }

  function toggleDrink(index: number) {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        Bebida: ((current.courses.Bebida as DailyMenuDrink[]) || []).map((drink, drinkIndex) =>
          drinkIndex === index ? { ...drink, active: !drink.active } : drink
        )
      }
    }));
  }

  function addDrink() {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        Bebida: [
          ...((current.courses.Bebida as DailyMenuDrink[]) || []),
          { name: "", active: true }
        ]
      }
    }));
  }

  function removeDrink(index: number) {
    setDraft((current) => ({
      ...current,
      courses: {
        ...current.courses,
        Bebida: ((current.courses.Bebida as DailyMenuDrink[]) || []).filter(
          (_, drinkIndex) => drinkIndex !== index
        )
      }
    }));
  }

  function setExtra(index: number, field: "name" | "price", value: string) {
    setDraft((current) => ({
      ...current,
      extras: (current.extras || []).map((extra, extraIndex) =>
        extraIndex === index
          ? {
              ...extra,
              [field]: field === "price" ? Number(value || 0) : value
            }
          : extra
      )
    }));
  }

  function addExtra() {
    setDraft((current) => ({
      ...current,
      extras: [...(current.extras || []), { name: "", price: 0 }]
    }));
  }

  function removeExtra(index: number) {
    setDraft((current) => ({
      ...current,
      extras: (current.extras || []).filter((_, extraIndex) => extraIndex !== index)
    }));
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
          Configuración del día
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          Comida corrida
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-neutral-500 dark:text-neutral-400">
          Agrega las opciones de cada tiempo. El cliente elegirá una opción por grupo antes de agregar.
        </p>
      </div>

      <form
        className="max-w-3xl rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-6"
        onSubmit={(e) => void save(e)}
      >
        {loading ? (
          <p className="py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Cargando configuración…
          </p>
        ) : (
          <div className="space-y-5">
            {/* Estado destacado */}
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl p-4 ring-1 transition ${
                draft.active
                  ? "bg-emerald-500/12 text-emerald-900 ring-emerald-500/25 dark:text-emerald-200"
                  : "bg-red-500/12 text-red-900 ring-red-500/25 dark:text-red-200"
              }`}
            >
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider opacity-75">
                  Estado de hoy
                </span>
                <strong className="font-display text-lg font-semibold">
                  {draft.active ? "Disponible para los clientes" : "Pausada (oculta del menú)"}
                </strong>
              </div>
              <Switch
                checked={draft.active}
                onCheckedChange={(checked) => setDraft({ ...draft, active: checked })}
                aria-label="Activar o pausar comida corrida"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Fecha del menú
                </span>
                <div className="flex gap-2">
                  <input
                    className={`${ADMIN_INPUT} min-w-0 flex-1`}
                    required
                    type="date"
                    value={draft.serviceDate}
                    onChange={(event) =>
                      setDraft({ ...draft, serviceDate: event.target.value })
                    }
                  />
                  <button
                    className="focus-ring min-h-11 shrink-0 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 dark:bg-white dark:text-neutral-950"
                    type="button"
                    onClick={() => setDraft({ ...draft, serviceDate: mexicoToday() })}
                  >
                    Hoy
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Precio por persona ($)
                </span>
                <input
                  className={ADMIN_INPUT}
                  min="1"
                  required
                  step="0.5"
                  type="number"
                  inputMode="decimal"
                  value={draft.price}
                  onChange={(event) =>
                    setDraft({ ...draft, price: Number(event.target.value) })
                  }
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Desde
                </span>
                <input
                  className={`${TIME_INPUT} w-full`}
                  required
                  type="time"
                  value={draft.availableFrom}
                  onChange={(event) =>
                    setDraft({ ...draft, availableFrom: event.target.value })
                  }
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                  Hasta
                </span>
                <input
                  className={`${TIME_INPUT} w-full`}
                  required
                  type="time"
                  value={draft.availableUntil}
                  onChange={(event) =>
                    setDraft({ ...draft, availableUntil: event.target.value })
                  }
                />
              </label>
            </div>

            <div className="grid gap-4">
              {(["Entrada", "Guarnición", "Plato fuerte"] as const).map((course) => {
                const options = (draft.courses[course] as string[]) || [];
                return (
                  <section
                    className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10"
                    key={course}
                  >
                    <h2 className="font-display text-lg font-semibold">{course}</h2>
                    <p className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
                      El cliente elegirá 1 de estas opciones.
                    </p>
                    <div className="grid gap-2">
                      {options.map((option, index) => (
                        <div className="flex items-center gap-2" key={`${course}-${index}`}>
                          <input
                            aria-label={`${course}, opción ${index + 1}`}
                            className={`${ADMIN_INPUT} min-w-0 flex-1 bg-[var(--paper)] dark:bg-neutral-900`}
                            maxLength={80}
                            placeholder={`Opción ${index + 1}`}
                            required
                            value={option}
                            onChange={(event) =>
                              setCourseOption(course, index, event.target.value)
                            }
                          />
                          <button
                            aria-label={`Quitar opción ${index + 1} de ${course}`}
                            className={BTN_ICON_DANGER}
                            disabled={options.length <= 1}
                            type="button"
                            onClick={() => removeCourseOption(course, index)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      className="focus-ring mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-40 dark:bg-white dark:text-neutral-950"
                      disabled={options.length >= 8}
                      type="button"
                      onClick={() => addCourseOption(course)}
                    >
                      <Plus size={15} /> Agregar otra opción
                    </button>
                  </section>
                );
              })}
            </div>

            <section className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10">
              <h2 className="font-display text-lg font-semibold">Bebidas</h2>
              <p className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
                El cliente elegirá 1 bebida. Activa o desactiva según disponibilidad.
              </p>
              <div className="grid gap-2">
                {((draft.courses.Bebida as DailyMenuDrink[]) || []).map((drink, index) => (
                  <div className="flex items-center gap-2.5" key={`Bebida-${index}`}>
                    <input
                      aria-label={`Bebida ${index + 1}`}
                      className={`${ADMIN_INPUT} min-w-0 flex-1 bg-[var(--paper)] dark:bg-neutral-900`}
                      maxLength={80}
                      placeholder={`Bebida ${index + 1}`}
                      required
                      value={drink.name}
                      onChange={(event) => setDrinkOption(index, event.target.value)}
                    />
                    <Switch
                      checked={drink.active !== false}
                      onCheckedChange={() => toggleDrink(index)}
                      aria-label={drink.active !== false ? "Desactivar bebida" : "Activar bebida"}
                    />
                    <button
                      aria-label={`Quitar bebida ${index + 1}`}
                      className={BTN_ICON_DANGER}
                      disabled={((draft.courses.Bebida as DailyMenuDrink[]) || []).length <= 1}
                      type="button"
                      onClick={() => removeDrink(index)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="focus-ring mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-40 dark:bg-white dark:text-neutral-950"
                disabled={((draft.courses.Bebida as DailyMenuDrink[]) || []).length >= 8}
                type="button"
                onClick={addDrink}
              >
                <Plus size={15} /> Agregar otra bebida
              </button>
            </section>

            <section className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10">
              <h2 className="font-display text-lg font-semibold">Extras con costo</h2>
              <p className="mb-3 text-xs text-neutral-500 dark:text-neutral-400">
                El cliente podrá elegir varios extras y su total subirá automáticamente.
              </p>
              <div className="grid gap-2.5">
                {(draft.extras || []).map((extra, index) => (
                  <div className="grid gap-2 sm:grid-cols-[1fr_130px_auto] sm:items-center" key={`extra-${index}`}>
                    <input
                      aria-label={`Extra ${index + 1}`}
                      className={`${ADMIN_INPUT} bg-[var(--paper)] dark:bg-neutral-900`}
                      maxLength={80}
                      placeholder={`Extra ${index + 1}`}
                      value={extra.name}
                      onChange={(event) => setExtra(index, "name", event.target.value)}
                    />
                    <input
                      aria-label={`Precio del extra ${index + 1}`}
                      className={`${ADMIN_INPUT} bg-[var(--paper)] dark:bg-neutral-900`}
                      min="0"
                      step="0.5"
                      type="number"
                      inputMode="decimal"
                      value={extra.price}
                      onChange={(event) => setExtra(index, "price", event.target.value)}
                    />
                    <button
                      aria-label={`Quitar extra ${index + 1}`}
                      className={BTN_ICON_DANGER}
                      type="button"
                      onClick={() => removeExtra(index)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="focus-ring mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 dark:bg-white dark:text-neutral-950"
                type="button"
                onClick={addExtra}
              >
                <Plus size={15} /> Agregar extra
              </button>
            </section>

            <button
              type="submit"
              className="focus-ring flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-neutral-950 px-5 text-sm font-semibold text-white transition active:opacity-80 disabled:opacity-50 dark:bg-white dark:text-neutral-950"
              disabled={(() => {
                if (saving) return true;
                const stringCoursesComplete = (["Entrada", "Guarnición", "Plato fuerte"] as const).every(
                  (course) => {
                    const options = (draft.courses[course] as string[]) || [];
                    return options.length > 0 && options.every((option) => option.trim().length > 0);
                  }
                );
                const drinks = (draft.courses.Bebida as DailyMenuDrink[]) || [];
                const drinksValid =
                  drinks.length > 0 && drinks.every((drink) => drink.name.trim().length > 0);
                return !stringCoursesComplete || !drinksValid;
              })()}
            >
              <Save size={17} /> {saving ? "Guardando…" : "Guardar y publicar"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

type CashAdjustment = {
  id: string;
  type: "income" | "expense";
  amount: number;
  concept: string;
  createdAt: string;
};

type OrderPaymentFilter = "all" | "cash" | "card";

function SalesAdmin({ pin }: { pin: string }) {
  const [period, setPeriod] = useState<SalesPeriod>("day");
  const [report, setReport] = useState<SalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [adjustments, setAdjustments] = useState<CashAdjustment[]>([]);
  const [adjustmentTotals, setAdjustmentTotals] = useState({ income: 0, expense: 0 });
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [adjType, setAdjType] = useState<"income" | "expense">("income");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjConcept, setAdjConcept] = useState("");
  const [savingAdjustment, setSavingAdjustment] = useState(false);
  const [deletingAdjustment, setDeletingAdjustment] = useState<CashAdjustment | null>(null);
  const [deleteAdjBusy, setDeleteAdjBusy] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<OrderPaymentFilter>("all");

  const load = useCallback(
    async (targetPeriod: SalesPeriod) => {
      setLoading(true);
      try {
        const range = getSalesRange(targetPeriod);
        const params = new URLSearchParams({ pin, ...range });
        const response = await fetch(`/api/admin/sales?${params}`, { cache: "no-store" });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          toastError(payload?.error || "No fue posible generar el corte");
          return;
        }
        setReport(payload as SalesReport);
        const adjustmentResponse = await fetch(`/api/admin/cash-adjustments?${params}`, {
          cache: "no-store"
        });
        const adjustmentPayload = await adjustmentResponse.json().catch(() => null);
        if (adjustmentResponse.ok && adjustmentPayload) {
          setAdjustments(adjustmentPayload.items ?? []);
          setAdjustmentTotals(adjustmentPayload.totals ?? { income: 0, expense: 0 });
        }
      } finally {
        setLoading(false);
      }
    },
    [pin]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void load(period), 0);
    const interval = window.setInterval(() => {
      if (!document.hidden) void load(period);
    }, 15000);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [load, period]);

  async function submitAdjustment() {
    const amount = Number(adjAmount);
    if (!adjAmount || isNaN(amount) || amount <= 0) {
      toastError("Escribe un monto válido para el ajuste.");
      return;
    }
    if (!adjConcept.trim()) {
      toastError("Escribe el concepto del ajuste.");
      return;
    }
    setSavingAdjustment(true);
    try {
      const response = await fetch("/api/admin/cash-adjustments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, type: adjType, amount, concept: adjConcept.trim() })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || "No se pudo registrar el ajuste");
        return;
      }
      setAdjAmount("");
      setAdjConcept("");
      setAdjustmentOpen(false);
      toastSuccess("Movimiento registrado en caja.");
      await load(period);
    } finally {
      setSavingAdjustment(false);
    }
  }

  async function confirmRemoveAdjustment() {
    if (!deletingAdjustment) return;
    setDeleteAdjBusy(true);
    try {
      const response = await fetch("/api/admin/cash-adjustments", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, id: deletingAdjustment.id })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        toastError(payload?.error || "No se pudo eliminar el ajuste");
        return;
      }
      toastSuccess("Movimiento eliminado.");
      setDeletingAdjustment(null);
      await load(period);
    } finally {
      setDeleteAdjBusy(false);
    }
  }

  function exportPdf() {
    const range = getSalesRange(period);
    const params = new URLSearchParams({
      pin,
      from: range.from,
      to: range.to,
      period: period === "day" || period === "yesterday" ? "day" : "week"
    });
    window.open(`/api/admin/sales/pdf?${params.toString()}`, "_blank");
  }

  function exportCsv() {
    if (!report) return;
    const range = getSalesRange(period);
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Folio", "Mesa", "Comensal", "Fecha", "Pago", "Estado", "Total", "Platillos"];
    const rows = report.orders.map((o) => [
      o.folio,
      o.tableCode,
      o.customerName || "",
      new Date(o.createdAt).toLocaleString("es-MX"),
      o.paymentMethod === "card" ? "Tarjeta" : o.paymentMethod === "cash" ? "Efectivo" : "Sin asignar",
      o.status,
      o.total,
      o.items.map((i) => `${i.quantity}x ${i.name}`).join(" | ")
    ]);
    const csv = [header, ...rows].map((row) => row.map(escape).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `corte-imperio-${range.from.slice(0, 10)}-${range.to.slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const maximumDaily = Math.max(...(report?.dailySales.map((day) => day.total) || [1]), 1);
  const maximumProduct = Math.max(
    ...(report?.topProducts.map((product) => product.quantity) || [1]),
    1
  );
  const cashExpected =
    (report?.summary.cashSales ?? 0) + adjustmentTotals.income - adjustmentTotals.expense;

  const cashSales = report?.summary.cashSales ?? 0;
  const cardSales = report?.summary.cardSales ?? 0;
  const unassignedSales = report?.summary.unassignedSales ?? 0;
  const mixTotal = cashSales + cardSales + unassignedSales;
  const cashPct = mixTotal > 0 ? Math.round((cashSales / mixTotal) * 100) : 0;
  const cardPct = mixTotal > 0 ? Math.round((cardSales / mixTotal) * 100) : 0;
  const unassignedPct = mixTotal > 0 ? Math.max(0, 100 - cashPct - cardPct) : 0;

  const filteredOrders = (report?.orders ?? []).filter((order) => {
    if (paymentFilter === "cash" && order.paymentMethod !== "cash") return false;
    if (paymentFilter === "card" && order.paymentMethod !== "card") return false;
    const q = orderSearch.trim().toLocaleLowerCase("es");
    if (q) {
      const haystack = `${order.folio} mesa ${order.tableCode} ${order.customerName || ""} ${order.items
        .map((i) => i.name)
        .join(" ")}`.toLocaleLowerCase("es");
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
            Pedidos realmente entregados
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Corte de caja
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-500 dark:text-neutral-400">
            Este cálculo registra lo pedido en la app. El cobro continúa realizándose directamente
            en el restaurante.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={BTN_SECONDARY} onClick={() => void load(period)}>
            <RefreshCw className={loading ? "animate-spin" : ""} size={15} /> Actualizar
          </button>
          <button type="button" className={BTN_SECONDARY} disabled={!report} onClick={exportCsv}>
            <FileDown size={15} /> Exportar CSV
          </button>
          <button type="button" className={BTN_PRIMARY} onClick={exportPdf}>
            <FileDown size={15} /> Exportar PDF
          </button>
        </div>
      </div>

      <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-black/[0.05] p-1 dark:bg-neutral-900">
        {(
          [
            ["day", "Hoy"],
            ["yesterday", "Ayer"],
            ["week", "7 días"],
            ["month", "Este mes"]
          ] as const
        ).map(([value, label]) => (
          <button
            type="button"
            className={`focus-ring shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition active:opacity-80 ${
              period === value
                ? "bg-[var(--paper)] text-[var(--ink)] shadow-xs dark:bg-neutral-800 dark:text-white"
                : "text-neutral-500 hover:text-[var(--ink)] dark:text-neutral-400 dark:hover:text-white"
            }`}
            key={value}
            onClick={() => setPeriod(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && !report ? (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-3xl bg-black/[0.05] dark:bg-neutral-900"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-3xl bg-black/[0.05] dark:bg-neutral-900" />
        </div>
      ) : report ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {[
              {
                label: "Consumo registrado",
                value: money(report.summary.grossSales),
                detail:
                  report.summary.unassignedOrders > 0
                    ? `${report.summary.unassignedOrders} pedidos sin método`
                    : "Solo pedidos entregados",
                icon: CircleDollarSign,
                badge: {
                  text: "Corte",
                  className: "bg-black/[0.06] text-[var(--ink)] dark:bg-white/10 dark:text-neutral-200"
                }
              },
              {
                label: "Efectivo",
                value: money(report.summary.cashSales),
                detail: `${report.summary.cashOrders} pedidos`,
                icon: Banknote,
                badge: {
                  text: "Cobrado",
                  className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                }
              },
              {
                label: "Tarjeta",
                value: money(report.summary.cardSales),
                detail: `${report.summary.cardOrders} pedidos`,
                icon: CreditCard,
                badge: {
                  text: "Cobrado",
                  className: "bg-sky-500/12 text-sky-700 dark:text-sky-300"
                }
              },
              {
                label: "Pedidos entregados",
                value: report.summary.orderCount,
                detail: `${report.summary.itemsSold} productos servidos`,
                icon: PackageCheck,
                badge: {
                  text: "Completado",
                  className: "bg-black/[0.06] text-[var(--ink)] dark:bg-white/10 dark:text-neutral-200"
                }
              },
              {
                label: "Ticket promedio",
                value: money(report.summary.averageTicket),
                detail: "Promedio por mesa/pedido",
                icon: TrendingUp,
                badge: {
                  text: "Promedio",
                  className: "bg-black/[0.06] text-[var(--ink)] dark:bg-white/10 dark:text-neutral-200"
                }
              },
              {
                label: "En proceso",
                value: report.summary.pendingOrders,
                detail: money(report.summary.pendingAmount),
                icon: CalendarDays,
                badge: {
                  text: "En curso",
                  className: "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                }
              }
            ].map(({ label, value, detail, icon: Icon, badge }) => (
              <Card
                className="rounded-[1.6rem] border-0 bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-5"
                key={label}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-black/[0.05] text-[var(--ink)] dark:bg-white/[0.08] dark:text-neutral-100">
                    <Icon size={18} />
                  </div>
                  <Badge
                    className={`h-auto rounded-full border-0 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${badge.className}`}
                  >
                    {badge.text}
                  </Badge>
                </div>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                  {label}
                </p>
                <strong className="mt-1 block font-display text-2xl font-bold tabular-nums sm:text-3xl">
                  {value}
                </strong>
                <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">
                  {detail}
                </span>
              </Card>
            ))}
          </div>

          {/* Proporción Efectivo vs Tarjeta */}
          <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold">Efectivo vs Tarjeta</h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Distribución por método de cobro en el periodo seleccionado.
                </p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
                {cashPct}% ef. · {cardPct}% tarj.
              </span>
            </div>
            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
              {mixTotal > 0 && (
                <div className="flex h-full w-full">
                  {cashPct > 0 && (
                    <div className="h-full bg-emerald-500" style={{ width: `${cashPct}%` }} />
                  )}
                  {cardPct > 0 && (
                    <div className="h-full bg-sky-500" style={{ width: `${cardPct}%` }} />
                  )}
                  {unassignedPct > 0 && (
                    <div
                      className="h-full bg-neutral-400/70"
                      style={{ width: `${unassignedPct}%` }}
                    />
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Ajustes manuales de caja */}
          <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">Caja</p>
                <h2 className="font-display text-2xl font-semibold">Ajustes manuales</h2>
              </div>
              <button
                type="button"
                className={BTN_SECONDARY}
                onClick={() => setAdjustmentOpen((value) => !value)}
              >
                <Plus size={15} />
                {adjustmentOpen ? "Cerrar" : "Registrar ajuste"}
              </button>
            </div>

            {adjustmentOpen && (
              <div className="mt-4 grid gap-3 rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10 sm:grid-cols-[auto_minmax(0,9rem)_1fr_auto] sm:items-center">
                <div className="inline-flex rounded-xl bg-[var(--paper)] p-1 ring-1 ring-black/[0.08] dark:bg-neutral-900 dark:ring-white/10">
                  {(["income", "expense"] as const).map((type) => (
                    <button
                      type="button"
                      key={type}
                      className={`focus-ring rounded-lg px-3 py-2 text-xs font-semibold transition active:opacity-80 ${
                        adjType === type
                          ? type === "income"
                            ? "bg-emerald-600 text-white"
                            : "bg-red-600 text-white"
                          : "text-neutral-500 dark:text-neutral-400"
                      }`}
                      onClick={() => setAdjType(type)}
                    >
                      {type === "income" ? "Entrada" : "Salida"}
                    </button>
                  ))}
                </div>
                <input
                  className={`${ADMIN_INPUT} bg-[var(--paper)] dark:bg-neutral-900`}
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  placeholder="Monto ($)"
                  value={adjAmount}
                  onChange={(event) => setAdjAmount(event.target.value)}
                />
                <input
                  className={`${ADMIN_INPUT} bg-[var(--paper)] dark:bg-neutral-900`}
                  type="text"
                  maxLength={200}
                  placeholder="Concepto (ej. compra de hielo)"
                  value={adjConcept}
                  onChange={(event) => setAdjConcept(event.target.value)}
                />
                <button
                  type="button"
                  className={BTN_PRIMARY}
                  disabled={savingAdjustment}
                  onClick={() => void submitAdjustment()}
                >
                  <Save size={15} />
                  {savingAdjustment ? "Guardando…" : "Guardar"}
                </button>
              </div>
            )}

            {adjustments.length ? (
              <ul className="mt-4 divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {adjustments.map((adjustment) => (
                  <li className="flex items-center gap-3 py-3" key={adjustment.id}>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${
                        adjustment.type === "income"
                          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : "bg-red-500/12 text-red-700 dark:text-red-300"
                      }`}
                    >
                      {adjustment.type === "income" ? "Entrada" : "Salida"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {adjustment.concept}
                    </span>
                    <time className="hidden shrink-0 text-xs text-neutral-500 dark:text-neutral-400 sm:inline">
                      {new Date(adjustment.createdAt).toLocaleString("es-MX", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </time>
                    <strong
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        adjustment.type === "income"
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {adjustment.type === "income" ? "+" : "−"}
                      {money(adjustment.amount)}
                    </strong>
                    <button
                      type="button"
                      className={BTN_ICON_DANGER}
                      aria-label="Eliminar ajuste"
                      onClick={() => setDeletingAdjustment(adjustment)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptySales message="Sin ajustes manuales en este periodo." />
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-emerald-500/10 p-4 ring-1 ring-emerald-500/20">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Efectivo esperado en caja
                </p>
                <strong className="mt-1 block font-display text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {money(cashExpected)}
                </strong>
                <span className="mt-1 block text-xs text-neutral-500 dark:text-neutral-400">
                  Efectivo vendido + entradas − salidas
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Entradas
                  </span>
                  <strong className="mt-1 block text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                    +{money(adjustmentTotals.income)}
                  </strong>
                </div>
                <div className="rounded-2xl bg-black/[0.03] p-4 ring-1 ring-black/[0.06] dark:bg-white/[0.04] dark:ring-white/10">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Salidas
                  </span>
                  <strong className="mt-1 block text-lg font-bold tabular-nums text-red-600 dark:text-red-400">
                    −{money(adjustmentTotals.expense)}
                  </strong>
                </div>
              </div>
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
                    Tendencia
                  </p>
                  <h2 className="font-display text-2xl font-semibold">Consumo por día</h2>
                </div>
                <BarChart3 className="text-neutral-900 dark:text-neutral-200" />
              </div>
              {report.dailySales.length ? (
                <div className="mt-6 flex min-h-48 items-end gap-3 overflow-x-auto pb-1">
                  {report.dailySales.map((day) => (
                    <div className="flex min-w-16 flex-1 flex-col items-center" key={day.day}>
                      <span className="mb-2 text-xs font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">
                        {money(day.total)}
                      </span>
                      <div
                        className="w-full min-w-12 rounded-t-2xl bg-neutral-950 transition-opacity hover:opacity-80 dark:bg-neutral-100"
                        style={{
                          height: `${Math.max(18, (day.total / maximumDaily) * 140)}px`
                        }}
                      />
                      <span className="mt-2 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                        {new Date(`${day.day}T12:00:00`).toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short"
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptySales message="Sin ventas registradas este periodo." />
              )}
            </section>

            <section className="rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:p-6">
              <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">Ranking</p>
              <h2 className="font-display text-2xl font-semibold">Lo más vendido</h2>
              {report.topProducts.length ? (
                <div className="mt-5 space-y-3">
                  {report.topProducts.slice(0, 6).map((product, index) => (
                    <Card
                      key={product.name}
                      className="rounded-2xl border-0 bg-black/[0.03] p-4 shadow-none ring-1 ring-black/[0.05] dark:bg-white/[0.04] dark:ring-white/10"
                    >
                      <div className="flex items-center gap-3 text-sm">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white dark:bg-white dark:text-neutral-950">
                          {index + 1}
                        </span>
                        <strong className="min-w-0 flex-1 truncate">{product.name}</strong>
                        <span className="font-bold tabular-nums">{product.quantity}</span>
                      </div>
                      <div className="ml-9 mt-2 h-2 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-neutral-950 transition-all dark:bg-white/90"
                          style={{ width: `${(product.quantity / maximumProduct) * 100}%` }}
                        />
                      </div>
                      <p className="ml-9 mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                        {money(product.revenue)} registrados
                      </p>
                    </Card>
                  ))}
                </div>
              ) : (
                <EmptySales message="El ranking aparecerá con el primer pedido entregado." />
              )}
            </section>
          </div>

          {/* Detalle de pedidos con buscador y filtro por método de pago */}
          <section className="overflow-hidden rounded-[1.75rem] bg-[var(--paper)] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
            <div className="space-y-3 border-b border-black/[0.06] p-5 dark:border-white/[0.08]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
                    Detalle
                  </p>
                  <h2 className="font-display text-2xl font-semibold">Pedidos del periodo</h2>
                </div>
                <span className="rounded-full bg-black/[0.06] px-3 py-1 text-xs font-semibold tabular-nums dark:bg-white/10">
                  {filteredOrders.length}
                </span>
              </div>

              {report.orders.length > 0 && (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <label className="flex min-h-10 flex-1 items-center gap-2 rounded-full bg-black/[0.04] px-3.5 py-1.5 ring-1 ring-black/[0.06] dark:bg-white/[0.05] dark:ring-white/10 sm:max-w-xs">
                    <Search size={14} className="shrink-0 text-neutral-400" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Buscar folio, mesa o comensal…"
                      className="w-full bg-transparent text-base text-[var(--ink)] outline-none placeholder:text-neutral-400 sm:text-xs"
                    />
                    {orderSearch && (
                      <button
                        type="button"
                        onClick={() => setOrderSearch("")}
                        aria-label="Limpiar búsqueda de pedidos"
                        className="rounded-full p-0.5 text-neutral-400 hover:text-[var(--ink)]"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </label>
                  <div className="flex gap-1.5">
                    {(
                      [
                        ["all", "Todos"],
                        ["cash", "Efectivo"],
                        ["card", "Tarjeta"]
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPaymentFilter(key)}
                        className={`focus-ring rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:opacity-80 ${
                          paymentFilter === key
                            ? "bg-neutral-950 text-white dark:bg-white dark:text-neutral-950"
                            : "bg-black/[0.05] text-neutral-600 dark:bg-white/[0.08] dark:text-neutral-300"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {filteredOrders.length ? (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {filteredOrders.map((order) => (
                  <article
                    className="grid gap-3 p-5 sm:grid-cols-[1fr_auto] sm:items-center"
                    key={order.id}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="tabular-nums">{order.folio}</strong>
                        <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">
                          Mesa {order.tableCode}
                        </span>
                        {order.customerName && (
                          <span className="rounded-full bg-black/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)] dark:bg-white/10">
                            👤 {order.customerName}
                          </span>
                        )}
                        <span className="text-xs text-neutral-500 dark:text-neutral-400">
                          {order.status === "delivered" ? "Entregado" : "En proceso"}
                        </span>
                        {order.paymentMethod && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                              order.paymentMethod === "cash"
                                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                                : "bg-sky-500/12 text-sky-700 dark:text-sky-300"
                            }`}
                          >
                            {order.paymentMethod === "cash" ? "Efectivo" : "Tarjeta"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 line-clamp-1 text-sm text-neutral-500 dark:text-neutral-400">
                        {order.items.map((item) => `${item.quantity}× ${item.name}`).join(" · ")}
                      </p>
                      <time className="mt-1 block text-xs text-neutral-400">
                        {new Date(order.createdAt).toLocaleString("es-MX", {
                          dateStyle: "medium",
                          timeStyle: "short"
                        })}
                      </time>
                    </div>
                    <strong className="font-display text-xl font-bold tabular-nums">
                      {money(order.total)}
                    </strong>
                  </article>
                ))}
              </div>
            ) : (
              <EmptySales
                message={
                  report.orders.length
                    ? "Ningún pedido coincide con ese filtro."
                    : "No hay pedidos registrados en este periodo."
                }
              />
            )}
          </section>
        </>
      ) : null}

      {/* Confirmación de eliminación de ajuste */}
      <Dialog
        open={Boolean(deletingAdjustment)}
        onOpenChange={(open) => {
          if (!open && !deleteAdjBusy) setDeletingAdjustment(null);
        }}
      >
        <DialogContent
          initialFocus={false}
          showCloseButton={false}
          overlayClassName="bg-black/45 backdrop-blur-[4px]"
          className="rounded-3xl bg-[var(--paper)] p-6 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
        >
          <DialogTitle className="font-display text-xl font-semibold">
            ¿Eliminar este movimiento de caja?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {deletingAdjustment
              ? `${deletingAdjustment.type === "income" ? "Entrada" : "Salida"}: ${deletingAdjustment.concept} (${money(deletingAdjustment.amount)})`
              : ""}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={deleteAdjBusy}
              onClick={() => setDeletingAdjustment(null)}
              className="focus-ring min-h-11 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-50 dark:bg-white/10 dark:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleteAdjBusy}
              onClick={() => void confirmRemoveAdjustment()}
              className="focus-ring min-h-11 rounded-full bg-red-600 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-50"
            >
              {deleteAdjBusy ? "Eliminando…" : "Sí, eliminar"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EmptySales({ message }: { message: string }) {
  return (
    <div className="my-6 rounded-2xl bg-black/[0.03] px-5 py-10 text-center text-sm text-neutral-500 dark:bg-white/[0.04] dark:text-neutral-400">
      {message}
    </div>
  );
}

// ─── Admin: Extras de Desayunos ───────────────────────────────────────────
type BreakfastExtra = {
  id: string;
  name: string;
  price: number;
  active: boolean;
  sortOrder: number;
};

function BreakfastAdmin({ pin }: { pin: string }) {
  const [extras, setExtras] = useState<BreakfastExtra[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [deletingExtra, setDeletingExtra] = useState<BreakfastExtra | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadExtras = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/breakfast-extras?pin=${encodeURIComponent(pin)}`, {
        cache: "no-store"
      });
      const data = await response.json().catch(() => []);
      if (Array.isArray(data)) setExtras(data);
    } catch {
      toastError("No se pudieron cargar los extras.");
    } finally {
      setLoading(false);
    }
  }, [pin]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadExtras(), 0);
    return () => window.clearTimeout(timer);
  }, [loadExtras]);

  async function createExtra(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const numPrice = Number(price);
    if (!trimmedName || isNaN(numPrice) || numPrice < 0) return;

    setSaving(true);
    try {
      const response = await fetch("/api/admin/breakfast-extras", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          id: null,
          name: trimmedName,
          price: numPrice,
          active: true,
          sortOrder: extras.length
        })
      });
      if (!response.ok) {
        toastError("Error al guardar extra.");
        return;
      }
      setName("");
      setPrice("");
      toastSuccess(`Extra "${trimmedName}" agregado.`);
      await loadExtras();
    } finally {
      setSaving(false);
    }
  }

  async function toggleExtra(extra: BreakfastExtra) {
    setTogglingId(extra.id);
    try {
      const response = await fetch("/api/admin/breakfast-extras", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          id: extra.id,
          name: extra.name,
          price: extra.price,
          active: !extra.active,
          sortOrder: extra.sortOrder
        })
      });
      if (!response.ok) {
        toastError("Error al actualizar extra.");
        return;
      }
      toastSuccess(extra.active ? `${extra.name} desactivado.` : `${extra.name} activado.`);
      await loadExtras();
    } finally {
      setTogglingId(null);
    }
  }

  async function saveInlineEdit(extra: BreakfastExtra) {
    const trimmedName = editName.trim();
    const numPrice = Number(editPrice);
    if (!trimmedName || isNaN(numPrice) || numPrice < 0) {
      toastError("Verifica el nombre y precio del extra.");
      return;
    }
    setTogglingId(extra.id);
    try {
      const response = await fetch("/api/admin/breakfast-extras", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pin,
          id: extra.id,
          name: trimmedName,
          price: numPrice,
          active: extra.active,
          sortOrder: extra.sortOrder
        })
      });
      if (!response.ok) {
        toastError("Error al actualizar extra.");
        return;
      }
      setEditingId(null);
      toastSuccess(`Extra "${trimmedName}" actualizado.`);
      await loadExtras();
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmDeleteExtra() {
    if (!deletingExtra) return;
    setDeleteBusy(true);
    try {
      const response = await fetch("/api/admin/breakfast-extras", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, id: deletingExtra.id })
      });
      if (!response.ok) {
        toastError("Error al eliminar extra.");
        return;
      }
      toastSuccess(`Extra "${deletingExtra.name}" eliminado.`);
      setDeletingExtra(null);
      await loadExtras();
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
            Extras de Desayunos
          </h2>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Estos extras aparecen en los productos de la categoría Desayunos.
          </p>
        </div>
        <button
          type="button"
          className={BTN_SECONDARY}
          onClick={() => void loadExtras()}
          disabled={loading}
        >
          <RefreshCw className={loading ? "animate-spin" : ""} size={15} />
          {loading ? "Cargando" : "Actualizar"}
        </button>
      </div>

      {/* Add new */}
      <form
        onSubmit={(e) => void createExtra(e)}
        className="grid gap-3 rounded-[1.6rem] bg-[var(--paper)] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10 sm:grid-cols-[1fr_130px_auto] sm:items-end"
      >
        <label className="block">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Nombre
          </span>
          <input
            className={`${ADMIN_INPUT} mt-1`}
            placeholder="Ej: Bistec asado"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
            Precio ($)
          </span>
          <input
            className={`${ADMIN_INPUT} mt-1`}
            type="number"
            min="0"
            step="0.5"
            inputMode="decimal"
            placeholder="35"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <button
          type="submit"
          className={BTN_PRIMARY}
          disabled={!name.trim() || price === "" || saving}
        >
          <Plus size={15} /> {saving ? "Agregando…" : "Agregar"}
        </button>
      </form>

      {/* List */}
      <div className="space-y-2.5">
        {extras.length === 0 && !loading && (
          <p className="rounded-2xl bg-[var(--paper)] py-10 text-center text-sm text-neutral-500 ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:text-neutral-400 dark:ring-white/10">
            No hay extras configurados. Agrega el primero arriba.
          </p>
        )}
        {extras.map((extra) => {
          const isEditing = editingId === extra.id;
          return (
            <div
              key={extra.id}
              className={`flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--paper)] p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] ring-1 transition dark:bg-neutral-900 ${
                extra.active
                  ? "ring-black/[0.06] dark:ring-white/10"
                  : "opacity-65 ring-black/[0.04] dark:ring-white/[0.06]"
              }`}
            >
              <Switch
                checked={extra.active}
                disabled={togglingId === extra.id}
                aria-label={`Activar o desactivar ${extra.name}`}
                onCheckedChange={() => void toggleExtra(extra)}
              />

              {isEditing ? (
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <input
                    className={`${ADMIN_INPUT} min-w-[140px] flex-1`}
                    aria-label="Nombre del extra"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                  <input
                    className={`${ADMIN_INPUT} w-24`}
                    type="number"
                    min="0"
                    step="0.5"
                    inputMode="decimal"
                    aria-label="Precio del extra"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={togglingId === extra.id}
                    onClick={() => void saveInlineEdit(extra)}
                    aria-label="Guardar cambios"
                    className="focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white transition active:opacity-80 disabled:opacity-50"
                  >
                    <Check size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancelar edición"
                    className={BTN_ICON}
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-[var(--ink)]">{extra.name}</p>
                    <p className="text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                      +{money(extra.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className={BTN_ICON}
                      onClick={() => {
                        setEditingId(extra.id);
                        setEditName(extra.name);
                        setEditPrice(String(extra.price));
                      }}
                      aria-label={`Editar extra ${extra.name}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className={BTN_ICON_DANGER}
                      onClick={() => setDeletingExtra(extra)}
                      aria-label={`Eliminar extra ${extra.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Confirmación de eliminación */}
      <Dialog
        open={Boolean(deletingExtra)}
        onOpenChange={(open) => {
          if (!open && !deleteBusy) setDeletingExtra(null);
        }}
      >
        <DialogContent
          initialFocus={false}
          showCloseButton={false}
          overlayClassName="bg-black/45 backdrop-blur-[4px]"
          className="rounded-3xl bg-[var(--paper)] p-6 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
        >
          <DialogTitle className="font-display text-xl font-semibold">
            ¿Eliminar &ldquo;{deletingExtra?.name}&rdquo;?
          </DialogTitle>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Se quitará este extra de los productos de Desayunos.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => setDeletingExtra(null)}
              className="focus-ring min-h-11 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-50 dark:bg-white/10 dark:text-white"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleteBusy}
              onClick={() => void confirmDeleteExtra()}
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
