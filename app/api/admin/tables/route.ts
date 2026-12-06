import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDbRpcPin, isAdminPinValid } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";

const tableSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  code: z.string().trim().min(1).max(10),
  name: z.string().trim().max(80).optional(),
  capacity: z.number().int().min(0).max(50).optional(),
  active: z.boolean().optional()
});

export async function GET(request: NextRequest) {
  const pin = request.nextUrl.searchParams.get("pin") || "";
  if (!isAdminPinValid(pin)) {
    return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });
  }

  const supabase = createServerClient();
  const { data, error } = await supabase.rpc("admin_tables", { p_pin: getDbRpcPin() });

  if (error) {
    console.error("admin_tables failed", error.code, error.message);
    return NextResponse.json(
      { error: "No fue posible consultar las mesas" },
      { status: 503 }
    );
  }
  return NextResponse.json(data || []);
}

export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ pin: z.string().min(1).max(20), id: z.string().uuid() })
    .safeParse(body);

  if (!parsed.success || !isAdminPinValid(parsed.data.pin)) {
    return NextResponse.json(
      { error: parsed.success ? "PIN incorrecto" : "Solicitud inválida" },
      { status: parsed.success ? 401 : 400 }
    );
  }

  const supabase = createServerClient();
  const { data, error } = await supabase.rpc("delete_admin_table", {
    p_pin: getDbRpcPin(),
    p_table_id: parsed.data.id,
  });

  if (error) {
    // 409 = the table still has orders / open sessions — caller must clear them first.
    if (error.code === "P0001" || /table_has_dependencies/i.test(error.message)) {
      const detail = (error as { details?: unknown }).details ?? null;
      return NextResponse.json(
        {
          error: "No se puede eliminar la mesa: tiene pedidos o sesiones activas.",
          details: detail,
        },
        { status: 409 }
      );
    }
    if (/table_not_found/i.test(error.message)) {
      return NextResponse.json({ error: "Mesa no encontrada" }, { status: 404 });
    }
    console.error("delete table failed", error.code, error.message);
    return NextResponse.json(
      { error: "No fue posible eliminar la mesa" },
      { status: 503 }
    );
  }
  return NextResponse.json(data ?? { ok: true });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ pin: z.string().min(1).max(20), table: tableSchema })
    .safeParse(body);

  if (!parsed.success || !isAdminPinValid(parsed.data.pin)) {
    return NextResponse.json(
      { error: parsed.success ? "PIN incorrecto" : "Datos de mesa inválidos" },
      { status: parsed.success ? 401 : 400 }
    );
  }

  const supabase = createServerClient();
  const { data, error } = await supabase.rpc("save_admin_table", {
    p_pin: getDbRpcPin(),
    p_table: parsed.data.table
  });

  if (error) {
    console.error("save_admin_table failed", error.code, error.message);
    return NextResponse.json(
      { error: "No fue posible guardar la mesa" },
      { status: 503 }
    );
  }
  return NextResponse.json(data, { status: 201 });
}