import { notFound } from "next/navigation";
import { activeTables } from "@/lib/menu";
import { createServerClient } from "@/lib/supabase/server";
import { MenuClient } from "@/components/menu-client";

export function generateStaticParams() {
  return activeTables.map((codigo) => ({ codigo }));
}

export default async function TablePage({
  params
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const tableCode = codigo.toUpperCase();
  if (!activeTables.includes(tableCode)) {
    if (!/^[A-Z]\d{1,2}$/.test(tableCode)) notFound();
    let existsActive = false;
    try {
      const supabase = createServerClient();
      const { data } = await supabase
        .from("tables")
        .select("code")
        .eq("code", tableCode)
        .eq("active", true)
        .maybeSingle();
      existsActive = Boolean(data?.code);
    } catch {
      existsActive = false;
    }
    if (!existsActive) notFound();
  }
  return <MenuClient tableCode={tableCode} />;
}
