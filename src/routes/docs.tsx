import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { Button } from "@/components/ui/button";
import { ApiKeyTester } from "@/components/docs/ApiKeyTester";
import { getSiteOrigin } from "@/lib/site-origin.functions";
import { getPublicApiTypes } from "@/lib/public-api.functions";
import { DEFAULT_PAGE_LIMIT, ERROR_DESCRIPTIONS, ERROR_STATUS, MAX_PAGE_LIMIT, type ApiErrorCode } from "@/lib/public-api";

const description =
  "Documentation de l'API LookupDB : authentification, recherche paginée, solde, suivi d'utilisation, limites, codes d'erreur, exemples et vérification de clé.";

export const Route = createFileRoute("/docs")({
  loader: async () => {
    const [origin, types] = await Promise.all([getSiteOrigin(), getPublicApiTypes()]);
    return { origin, types };
  },
  head: ({ loaderData }) => {
    const SITE = loaderData?.origin ?? "https://lookupdb.org";
    return {
      meta: [
        { title: "Documentation API — LookupDB" },
        { name: "description", content: description },
        { property: "og:title", content: "Documentation API — LookupDB" },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: SITE + "/docs" },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: SITE + "/docs" }],
    };
  },
  errorComponent: () => <p className="p-10 text-sm text-muted-foreground">Documentation momentanément indisponible.</p>,
  notFoundComponent: () => <p className="p-10 text-sm text-muted-foreground">Page introuvable.</p>,
  component: DocsPage,
});

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-surface p-4 font-mono text-xs leading-relaxed text-foreground">
      {children}
    </pre>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="panel scroll-mt-24 p-6 sm:p-7">
      <h2 className="text-lg font-semibold sm:text-xl">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function DocsPage() {
  const { origin, types } = Route.useLoaderData();
  const base = `${origin}/api/public/v1`;
  const codes = Object.keys(ERROR_STATUS) as ApiErrorCode[];
  const available = types.filter((t) => t.available);
  const unavailable = types.filter((t) => !t.available);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-14">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-widest text-success">API v1</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">Documentation de l'API</h1>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Une recherche lancée coûte 1 crédit. Une clé refusée, un paramètre faux, un module désactivé ou des sources en panne ne coûtent rien.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild variant="surface" size="sm">
              <a href="/api/public/v1/openapi.json">Spécification OpenAPI</a>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/tarifs">Obtenir une clé</Link>
            </Button>
          </div>
        </div>

        <nav aria-label="Sommaire" className="mt-8 flex flex-wrap gap-1.5 text-xs">
          {[
            ["#tester", "Vérifier ma clé"],
            ["#auth", "Authentification"],
            ["#search", "Recherche"],
            ["#exemples", "Exemples"],
            ["#me", "Solde"],
            ["#usage", "Utilisation"],
            ["#limites", "Limites"],
            ["#errors", "Erreurs"],
            ["#types", "Types"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="rounded-full border border-border bg-surface px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>

        <div className="mt-6 space-y-5">
          <Section id="tester" title="Vérifier ma clé">
            <p>Colle ta clé pour voir tout de suite ton solde, ta date de fin, tes limites et tes appels des 7 derniers jours.</p>
            <ApiKeyTester />
          </Section>

          <Section id="auth" title="Authentification">
            <p>Envoie ta clé dans l'en-tête <code className="font-mono text-foreground">Authorization: Bearer ldb_…</code> ou <code className="font-mono text-foreground">X-API-Key</code>. Jamais dans l'adresse.</p>
            <p>Adresse de base : <code className="break-all font-mono text-foreground">{base}</code></p>
          </Section>

          <Section id="search" title="Recherche — GET /search">
            <p>Paramètres : <code className="font-mono text-foreground">type</code>, <code className="font-mono text-foreground">query</code>, <code className="font-mono text-foreground">limit</code> (1 à {MAX_PAGE_LIMIT}, défaut {DEFAULT_PAGE_LIMIT}), <code className="font-mono text-foreground">offset</code>, <code className="font-mono text-foreground">format</code> (<code className="font-mono">json</code> par défaut, <code className="font-mono">flat</code> pour l'ancien format). Aussi en POST avec un corps JSON.</p>
            <Code>{`curl -H "Authorization: Bearer ldb_..." \\
  "${base}/search?type=email&query=cible@exemple.com&limit=100"`}</Code>
            <Code>{`{
  "success": true,
  "request_id": "6f1c…",
  "type": "email",
  "query": "cible@exemple.com",
  "total": 230, "count": 100, "offset": 0, "limit": 100,
  "has_more": true, "next_offset": 100,
  "credits_left": 41,
  "sources": { "ok": 1, "failed": 0 },
  "format": "json",
  "results": [
    { "dataset": "nom_de_la_base", "data": { "email": "…", "telephones": ["…"], "adresse": { "ville": "…" } } }
  ]
}`}</Code>
            <p>Les fiches sont regroupées par base d'origine (<code className="font-mono text-foreground">dataset</code>). Les noms de champs sont en minuscules, sans accent ni point ; les listes sont de vrais tableaux. Les accents des valeurs sont conservés.</p>
            <p>Pagination : tant que <code className="font-mono text-foreground">has_more</code> vaut true, rappelle avec <code className="font-mono text-foreground">offset=next_offset</code>. Chaque appel coûte 1 crédit : prends un <code className="font-mono">limit</code> élevé pour limiter les appels. Certaines sources plafonnent elles-mêmes le nombre de fiches renvoyées.</p>
          </Section>

          <Section id="exemples" title="Exemples prêts à copier">
            <p>JavaScript, avec lecture de toutes les pages :</p>
            <Code>{`const BASE = "${base}";
const headers = { Authorization: "Bearer " + process.env.LOOKUPDB_KEY };

async function search(type, query) {
  const all = [];
  let offset = 0;
  while (offset !== null) {
    const url = BASE + "/search?type=" + type + "&query=" + encodeURIComponent(query) + "&limit=500&offset=" + offset;
    const res = await fetch(url, { headers });
    const body = await res.json();
    if (res.status === 429) {            // crédits ou limite par minute
      await new Promise((r) => setTimeout(r, Number(res.headers.get("retry-after") ?? 60) * 1000));
      continue;
    }
    if (!body.success) throw new Error(body.code + " : " + body.error);
    all.push(...body.results);
    offset = body.has_more ? body.next_offset : null;
  }
  return all;
}`}</Code>
            <p>Python :</p>
            <Code>{`import os, requests

BASE = "${base}"
HEADERS = {"Authorization": "Bearer " + os.environ["LOOKUPDB_KEY"]}

r = requests.get(BASE + "/search", headers=HEADERS,
                 params={"type": "email", "query": "cible@exemple.com", "limit": 500}, timeout=30)
body = r.json()
if not body["success"]:
    raise SystemExit(body["code"] + " : " + body["error"])
print(body["total"], "fiches -", body["credits_left"], "crédits restants")`}</Code>
            <p>Garde la clé dans une variable d'environnement, jamais dans le code d'un site ou d'une application que d'autres peuvent ouvrir.</p>
          </Section>

          <Section id="me" title="Solde — GET /me (gratuit)">
            <Code>{`{ "success": true, "key_type": "permanent", "credits_left": 42, "daily_credits": 50,
  "credits_reset_at": "…T00:00:00.000Z", "expires_at": null, "total_calls": 812 }`}</Code>
            <p>Chaque réponse porte aussi <code className="font-mono text-foreground">X-Credits-Limit</code>, <code className="font-mono text-foreground">X-Credits-Remaining</code>, <code className="font-mono text-foreground">X-Credits-Reset</code> (minuit UTC) et <code className="font-mono text-foreground">X-Request-Id</code>. Les clés temporaires sont limitées à 60 appels par heure et <code className="font-mono text-foreground">Retry-After</code> en cas de dépassement.</p>
          </Section>

          <Section id="usage" title="Utilisation — GET /usage (gratuit)">
            <p>Tes appels des 7 derniers jours, par jour et par type, avec les 20 derniers appels et le temps de réponse moyen. Le texte que tu recherches n'est jamais enregistré : seuls le type, le résultat, le nombre de fiches et la durée le sont, pendant 30 jours.</p>
            <Code>{`{ "success": true, "credits_left": 42, "daily_credits": 50, "total_calls": 812, "period_days": 7,
  "days": [ { "day": "2026-12-05", "calls": 18, "ok": 17, "errors": 1 } ],
  "by_type": [ { "type": "email", "calls": 11 } ],
  "recent": [ { "at": "…", "type": "email", "status": 200, "code": "OK", "results": 34, "duration_ms": 820 } ],
  "avg_duration_ms": 790 }`}</Code>
          </Section>

          <Section id="limites" title="Limites d'une clé">
            <ul className="list-disc space-y-1.5 pl-5">
              <li><span className="text-foreground">Crédits par jour</span> : rechargés à minuit UTC. À zéro, l'API répond <code className="font-mono text-foreground">CREDITS_EXHAUSTED</code>.</li>
              <li><span className="text-foreground">Appels par minute</span> : 60 par défaut, réglé par l'administrateur. Au-delà, <code className="font-mono text-foreground">RATE_LIMITED</code> avec <code className="font-mono text-foreground">Retry-After</code> ; aucun crédit décompté. Suis <code className="font-mono text-foreground">X-RateLimit-Limit</code> et <code className="font-mono text-foreground">X-RateLimit-Remaining</code>.</li>
              <li><span className="text-foreground">Types autorisés</span> : une clé peut être limitée à certains types. Les autres répondent <code className="font-mono text-foreground">TYPE_NOT_ALLOWED</code>. La liste est dans <code className="font-mono text-foreground">/me</code>.</li>
              <li><span className="text-foreground">Adresses IP</span> : une clé peut être réservée à certaines adresses. Ailleurs, elle répond <code className="font-mono text-foreground">IP_NOT_ALLOWED</code>.</li>
              <li><span className="text-foreground">Date de fin</span> : après elle, <code className="font-mono text-foreground">KEY_EXPIRED</code>.</li>
            </ul>
          </Section>

          <Section id="other" title="Santé et types — GET /health, GET /types (sans clé)">
            <p><code className="font-mono text-foreground">/health</code> indique si le service et la base répondent. <code className="font-mono text-foreground">/types</code> donne pour chaque type le format attendu, un exemple et s'il est disponible maintenant.</p>
          </Section>

          <Section id="errors" title="Erreurs">
            <Code>{`{ "success": false, "error": "Aucun module actif pour le type « ip ». Aucun crédit décompté.",
  "code": "MODULE_UNAVAILABLE", "request_id": "…", "credits_left": 42 }`}</Code>
            <p>Teste toujours <code className="font-mono text-foreground">code</code>, pas le texte.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="text-foreground">
                  <tr className="border-b border-border"><th className="py-2 pr-3">Code</th><th className="py-2 pr-3">HTTP</th><th className="py-2">Signification</th></tr>
                </thead>
                <tbody>
                  {codes.map((c) => (
                    <tr key={c} className="border-b border-border/60">
                      <td className="py-2 pr-3 font-mono text-foreground">{c}</td>
                      <td className="py-2 pr-3 font-mono">{ERROR_STATUS[c]}</td>
                      <td className="py-2">{ERROR_DESCRIPTIONS[c]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="types" title={`Types disponibles (${available.length})`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="text-foreground">
                  <tr className="border-b border-border"><th className="py-2 pr-3">type</th><th className="py-2 pr-3">Ce qu'il faut envoyer</th><th className="py-2">Exemple</th></tr>
                </thead>
                <tbody>
                  {available.map((t) => (
                    <tr key={t.type} className="border-b border-border/60">
                      <td className="py-2 pr-3 font-mono text-foreground">{t.type}{t.aliases.length ? ` (${t.aliases.join(", ")})` : ""}</td>
                      <td className="py-2 pr-3">{t.query_format}</td>
                      <td className="py-2 font-mono">{t.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {unavailable.length > 0 && (
              <p>Désactivés pour l'instant (aucun crédit décompté si tu les appelles) : <span className="font-mono text-foreground">{unavailable.map((t) => t.type).join(", ")}</span>.</p>
            )}
          </Section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
