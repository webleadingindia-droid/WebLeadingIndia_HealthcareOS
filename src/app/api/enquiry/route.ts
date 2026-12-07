// The public website's contact form. No sign-in; the database function validates and rate-limits.
import { z } from "zod";
import { DataError } from "@/server/data";
import { handle } from "@/server/http";
import { api } from "@/server/supabase";

const text = (max: number) => z.string().trim().max(max).default("");
const schema = z.object({
  name: z.string().trim().min(2).max(120), phone: z.string().trim().regex(/^[6-9]\d{9}$/),
  clinic: text(150), email: z.union([z.literal(""), z.string().email().max(150)]).default(""), city: text(80), message: text(2000),
  website: text(200), // hidden field: only automated spam fills it
});

export const POST = (request: Request) => handle(request, async (body) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new DataError("Enter your name and a 10-digit mobile number");
  const v = parsed.data;
  if (v.website) return;
  const res = await api("/rest/v1/rpc/website_enquiry", { method: "POST", body: { p_name: v.name, p_clinic: v.clinic, p_phone: v.phone, p_email: v.email, p_city: v.city, p_message: v.message } });
  if (res.status >= 300) {
    if (res.data?.code === "P0001") throw new DataError(res.data.message, 429);
    throw new DataError("Your request could not be sent. Please call or email us.", 502);
  }
});
