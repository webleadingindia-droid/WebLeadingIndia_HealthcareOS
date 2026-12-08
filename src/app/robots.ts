import type { MetadataRoute } from "next";

// The sample-data view, API and signed-in panels are not meant to appear in search results.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/demo", "/api/", "/login", "/reset-password"] }] };
}
