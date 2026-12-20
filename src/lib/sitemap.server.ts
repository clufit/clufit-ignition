import { and, desc, isNotNull, lte } from "drizzle-orm";
import { db } from "../../db/index";
import { journalArticles } from "../../db/schema";
import { categories, categorySlug } from "@/lib/clufit-data";
import { absoluteUrl } from "@/lib/site";

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function urlEntry(loc: string, lastmod?: string): string {
  return `<url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`;
}

export async function buildSitemapXml(): Promise<string> {
  const articles = await db
    .select()
    .from(journalArticles)
    .where(
      and(isNotNull(journalArticles.publishedAt), lte(journalArticles.publishedAt, new Date())),
    )
    .orderBy(desc(journalArticles.publishedAt));

  const staticPaths = [
    "/",
    "/journal",
    ...categories.filter((c) => c !== "All").map((c) => `/journal/${categorySlug(c)}`),
    "/about",
    "/resources",
    "/contact",
    "/privacy",
    "/terms",
  ];

  const entries = [
    ...staticPaths.map((p) => urlEntry(absoluteUrl(p))),
    ...articles.map((a) =>
      urlEntry(
        absoluteUrl(`/journal/${a.slug}`),
        (a.updatedAt ?? a.publishedAt ?? a.createdAt).toISOString(),
      ),
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`;
}
