/** True when a Supabase URL was set at build time. */
export const CONFIGURED = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
/**
 * Live mode reads real data. The private /demo link sets a cookie that switches this browser to sample data.
 * It changes only what the screens show, never what the server allows.
 */
export const LIVE = CONFIGURED && !(typeof document !== "undefined" && /(?:^|; )wli-demo=1/.test(document.cookie));
