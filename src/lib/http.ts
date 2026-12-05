export class HttpError extends Error { constructor(message: string, public status: number) { super(message); } }
async function read(res: Response) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(data.error ?? "Request failed", res.status);
  return data;
}
export const get = async (url: string) => read(await fetch(url, { cache: "no-store" }));
export const post = async (url: string, body: object) =>
  read(await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body, (_, v) => (v === undefined ? null : v)) }));
