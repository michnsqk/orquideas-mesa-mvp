"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Printer, Share2, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type TableEntry = { code: string; name?: string };

/**
 * Modal estilo Apple + Pixel para mostrar/imprimir/descargar/compartir el QR de una mesa.
 * La URL apunta a /mesa/[codigo].
 */
export function TableQrModal({
  table,
  appUrl,
  onClose
}: {
  table: TableEntry | null;
  appUrl: string;
  onClose: () => void;
}) {
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const origin =
    appUrl && !appUrl.includes("localhost")
      ? appUrl
      : typeof window !== "undefined"
        ? window.location.origin
        : appUrl;
  const url = table ? `${origin.replace(/\/$/, "")}/mesa/${encodeURIComponent(table.code)}` : "";

  useEffect(() => {
    if (!table) {
      const id = setTimeout(() => {
        setImage(null);
        setFailed(false);
        setCopied(false);
      }, 0);
      return () => clearTimeout(id);
    }
    let active = true;
    const id = setTimeout(() => {
      setImage(null);
      setFailed(false);
      setCopied(false);
    }, 0);
    QRCode.toDataURL(url, {
      errorCorrectionLevel: "H",
      margin: 1,
      width: 720,
      color: { dark: "#111111", light: "#FFFFFF" }
    })
      .then((dataUrl) => {
        if (active) {
          setImage(dataUrl);
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [table, url]);

  function download() {
    if (!image || !table) return;
    const link = document.createElement("a");
    link.href = image;
    link.download = `mesa-${table.code}.png`;
    link.click();
  }

  function print() {
    if (!image || !table) return;
    const win = window.open("", "_blank", "width=420,height=620");
    if (!win) return;
    win.document.write(
      `<!doctype html><html><head><title>QR Mesa ${table.code}</title>` +
        `<style>body{font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:32px}` +
        `img{width:320px;height:320px;border-radius:16px;border:1px solid #e5e5e5;padding:8px}` +
        `strong{font-size:64px;display:block;margin-top:8px}h2{font-size:20px;margin:0;color:#444}` +
        `p{color:#777;font-size:12px;word-break:break-all;max-width:320px;margin:8px auto}` +
        `@media print{body{padding:0}}</style></head>` +
        `<body><img src="${image}" alt="QR mesa ${table.code}"/><strong>${table.code}</strong>` +
        `<h2>${table.name ?? ""}</h2><p>${url}</p>` +
        `<script>window.onload=function(){window.print()}<\\/script></body></html>`
    );
    win.document.close();
  }

  function copyLink() {
    if (!url) return;
    void navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const whatsappUrl = table
    ? `https://wa.me/?text=${encodeURIComponent(`Menú digital Imperio · Mesa ${table.code}\n${url}`)}`
    : "";

  return (
    <Dialog
      open={Boolean(table)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        variant="sheet"
        initialFocus={false}
        showCloseButton={false}
        overlayClassName="bg-black/45 backdrop-blur-[4px]"
        className="gap-0 bg-[var(--paper)] p-0 text-[var(--ink)] dark:bg-neutral-900 dark:text-neutral-100"
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
          <div className="text-left">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500 dark:text-neutral-400">
              Código QR
            </p>
            <DialogTitle className="font-display text-2xl font-semibold tracking-[-0.025em]">
              Mesa {table?.code}
            </DialogTitle>
          </div>
          <button
            type="button"
            aria-label="Cerrar modal QR"
            onClick={onClose}
            className="focus-ring grid h-9 w-9 place-items-center rounded-full bg-black/[0.06] text-[var(--ink)] transition active:opacity-75 dark:bg-white/[0.1] dark:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center">
          {failed ? (
            <p className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300">
              No se pudo generar el código QR. Intenta de nuevo.
            </p>
          ) : image ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image}
                alt={`Código QR de la mesa ${table?.code}`}
                className="mx-auto aspect-square w-56 rounded-2xl border border-black/[0.08] bg-white p-2.5 shadow-xs dark:border-white/15 sm:w-64"
              />
              <p className="mt-3 text-sm font-semibold">
                Mesa {table?.code}
                {table?.name ? ` · ${table.name}` : ""}
              </p>
              <p className="mt-1 break-all text-[11px] text-neutral-500 dark:text-neutral-400">
                {url}
              </p>
            </>
          ) : (
            <div className="mx-auto aspect-square w-56 animate-pulse rounded-2xl bg-black/[0.06] dark:bg-white/10 sm:w-64" />
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={download}
              disabled={!image}
              className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-neutral-950 px-4 text-xs font-semibold text-white transition active:opacity-80 disabled:opacity-40 dark:bg-white dark:text-neutral-950"
            >
              <Download size={15} /> Descargar QR
            </button>
            <button
              type="button"
              onClick={print}
              disabled={!image}
              className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-40 dark:bg-white/[0.1] dark:text-white"
            >
              <Printer size={15} /> Imprimir
            </button>
            <button
              type="button"
              onClick={copyLink}
              disabled={!url}
              className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-black/[0.06] px-4 text-xs font-semibold text-[var(--ink)] transition active:opacity-80 disabled:opacity-40 dark:bg-white/[0.1] dark:text-white"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copiado" : "Copiar enlace"}
            </button>
            <a
              href={whatsappUrl || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-xs font-semibold text-white transition active:opacity-80"
            >
              <Share2 size={15} /> WhatsApp
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
