import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getSiteOrigin } from "@/lib/site-origin.functions";

// Chaque domaine connecté (lookupdb.org, breachscan.bio) déclare ses propres adresses.
const PATHS: Array<{ path: string; changefreq: "weekly" | "monthly"; priority: string }> = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/tarifs", changefreq: "monthly", priority: "0.8" },
  { path: "/statut", changefreq: "weekly", priority: "0.6" },
  { path: "/classement", changefreq: "weekly", priority: "0.7" },
  { path: "/actualites", changefreq: "weekly", priority: "0.7" },
  { path: "/statistiques", changefreq: "weekly", priority: "0.7" },
  { path: "/verifier", changefreq: "monthly", priority: "0.8" },
  { path: "/guide", changefreq: "monthly", priority: "0.8" },
  { path: "/docs", changefreq: "monthly", priority: "0.6" },
  { path: "/application", changefreq: "monthly", priority: "0.5" },
  { path: "/sources", changefreq: "weekly", priority: "0.7" },
  { path: "/auth", changefreq: "monthly", priority: "0.6" },
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const base = await getSiteOrigin();

        const urls = PATHS.map((e) =>
          [
            `  <url>`,
            `    <loc>${base}${e.path}</loc>`,
            `    <changefreq>${e.changefreq}</changefreq>`,
            `    <priority>${e.priority}</priority>`,
            `  </url>`,
          ].join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
