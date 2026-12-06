import Link from "next/link";
import { ArrowLeft, Printer, ShoppingBag } from "lucide-react";
import { getDbRpcPin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import { QRGrid } from "@/components/qr-grid";
import { ThemeToggle } from "@/components/theme-toggle";
import { LlevarQR } from "./llevar-qr";

export const dynamic = "force-dynamic";

type DbTable = {
  code: string;
  name: string;
  active: boolean;
};

export default async function QRPage() {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

  const supabase = createServerClient();
  const { data, error } = await supabase.rpc("admin_tables", {
    p_pin: getDbRpcPin()
  });

  if (error) {
    console.error("admin_tables failed", error.code, error.message);
  }

  const tables = ((data ?? []) as DbTable[]).filter((t) => t.active !== false);

  return (
    <main className="min-h-dvh bg-[var(--cream)] pb-14 text-[var(--ink)]">
      <header className="no-print sticky top-0 z-20 border-b border-black/[0.06] bg-[var(--cream)]/88 backdrop-blur-xl dark:border-white/[0.08]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Link
              className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--paper)] px-3.5 text-xs font-semibold text-[var(--ink)] ring-1 ring-black/[0.07] transition active:opacity-80 dark:bg-neutral-900 dark:ring-white/10"
              href="/admin"
            >
              <ArrowLeft size={15} /> Admin
            </Link>
            <div>
              <p className="eyebrow text-[var(--terracotta)] dark:text-[var(--gold)]">
                Material para impresión
              </p>
              <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
                Códigos QR de mesas
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <PrintButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 sm:px-8">
        <QRGrid
          appUrl={appUrl}
          tables={tables.map((t) => ({
            code: t.code,
            name: t.name
          }))}
        />
        <div className="mt-10">
          <p className="eyebrow mb-4 text-center text-neutral-500 dark:text-neutral-400">
            QR para llevar
          </p>
          <div className="qr-card mx-auto max-w-xs rounded-[2rem] bg-[var(--paper)] p-6 text-center shadow-[0_1px_3px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.06] dark:bg-neutral-900 dark:ring-white/10">
            <div className="mb-4 flex items-center justify-center gap-2">
              <ShoppingBag size={17} className="text-[var(--terracotta)] dark:text-[var(--gold)]" />
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                Para llevar
              </span>
            </div>
            <LlevarQR url={`${appUrl}/llevar`} />
            <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
              Escanea para ordenar y recoger
            </p>
          </div>
        </div>
        <p className="no-print mt-6 flex items-center justify-center gap-2 text-sm text-neutral-500 dark:text-neutral-400">
          <Printer size={16} /> Imprime en tamaño carta al 100%.
        </p>
      </div>
    </main>
  );
}
