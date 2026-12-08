import { supabase } from "@/integrations/supabase/client";
import { loadForUser, useStore } from "./store";

export async function refreshData() {
  const { data } = await supabase.auth.getUser();
  if (data.user) await loadForUser(data.user.id, data.user.email ?? "");
}
// Existing store has a generic table adapter; shared admin CRUD uses the same boundary and RLS.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const tables = supabase as unknown as { from: (name: string) => any };
export async function saveRow(table: string, row: object) {
  const { error } = await tables.from(table).upsert(row);
  if (error) throw new Error(error.message);
  await refreshData();
}
export async function deleteRow(table: string, id: string) {
  const { error } = await tables.from(table).delete().eq("id", id);
  if (error) throw new Error(error.message);
  await refreshData();
}
export function useAdmin() {
  return useStore().admin;
}
