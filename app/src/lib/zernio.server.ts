import { z } from "zod";
export async function zernioRequest(path: string, key: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${key}`);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`https://zernio.com/api/v1${path}`, {
    ...init,
    headers,
    redirect: "manual",
  });
  if (!response.ok)
    throw new Error(
      `Zernio não concluiu a conexão (${response.status}). Confira as permissões e o plano no Zernio.`,
    );
  return response.json() as Promise<unknown>;
}
export const profileSchema = z.object({
  _id: z.string(),
  externalId: z.string().nullable().optional(),
});
export const accountsSchema = z.object({
  accounts: z.array(
    z.object({ _id: z.string(), platform: z.string(), username: z.string().default("") }),
  ),
});
