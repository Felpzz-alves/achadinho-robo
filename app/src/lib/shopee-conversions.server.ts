import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { dayBounds, conversionRows, type Sale } from "./campaign-analysis";
export class ConversionError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export async function shopeeConversions(
  admin: SupabaseClient<Database>,
  userId: string,
  date: string,
) {
  const bounds = dayBounds(date);
  const sales: Sale[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin
      .from("shopee_vendas")
      .select("*")
      .eq("user_id", userId)
      .gte("horario_pedido", bounds.start)
      .lt("horario_pedido", bounds.end)
      .order("id")
      .range(offset, offset + 999);
    if (error) throw new ConversionError(500, "Não foi possível consultar as vendas importadas.");
    sales.push(...data);
    if (data.length < 1000) break;
  }
  return { rows: conversionRows(sales) };
}
