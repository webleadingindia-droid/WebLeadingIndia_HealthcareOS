import { NextResponse } from "next/server";
import { DataError } from "./data";

/** JSON route wrapper: blocks cross-site posts and never leaks internal errors. */
export async function handle(request: Request, fn: (body: any) => Promise<unknown>) {
  try {
    let body: unknown;
    if (request.method !== "GET") {
      const origin = request.headers.get("origin");
      const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
      if ((origin && new URL(origin).host !== host) || !request.headers.get("content-type")?.startsWith("application/json")) throw new DataError("Request blocked", 403);
      body = await request.json().catch(() => { throw new DataError("Invalid request"); });
    }
    return NextResponse.json((await fn(body)) ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DataError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("API error:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
