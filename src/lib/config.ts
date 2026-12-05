/** Live mode is on when a Supabase URL is configured at build time; otherwise the app runs on demo data. */
export const LIVE = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
