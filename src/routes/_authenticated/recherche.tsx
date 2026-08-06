import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Coins, Download, History, Loader2, Search, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SEARCH_TYPES, type SearchTypeId } from "@/lib/search-types";
import { getAvailableTypes, getMyAccount, runLookup } from "@/lib/lookup.functions";
import { formatFields } from "@/lib/field-labels";
import { validateQuery } from "@/lib/query-validation";

export const Route = createFileRoute("/_authenticated/recherche")({
  head: () => ({
    meta: [
      { title: "Console de recherche — LookupDB" },
      {
        name: "description",
        content: "Lancez une recherche OSINT multi-sources et consultez le dossier consolidé.",
      },
      { property: "og:title", content: "Console de recherche — LookupDB" },
      { property: "og:description", content: "Recherche OSINT multi-sources en temps réel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SearchConsole,
});

function SearchConsole() {
  const queryClient = useQueryClient();
  const account = useServerFn(getMyAccount);
  const lookup = useServerFn(runLookup);

  const [type, setType] = useState<SearchTypeId>("identite");
  const [query, setQuery] = useState("");
  const [formatError, setFormatError] = useState<string | null>(null);


  const accountQuery = useQuery({ queryKey: ["account"], queryFn: () => account({}) });
  const availableFn = useServerFn(getAvailableTypes);
  const availableQuery = useQuery({ queryKey: ["available-types"], queryFn: () => availableFn({}) });
  const availableTypes = availableQuery.data;
  const visibleTypes = availableTypes
    ? SEARCH_TYPES.filter((t) => availableTypes.includes(t.id))
    : [];

  const mutation = useMutation({
    mutationFn: (vars: { type: SearchTypeId; query: string }) => lookup({ data: vars }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["account"] }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["available-types"] }),
  });

  const effectiveType = visibleTypes.some((t) => t.id === type) ? type : (visibleTypes[0]?.id ?? type);
  const active = visibleTypes.find((t) => t.id === effectiveType);
  const credits = accountQuery.data?.profile?.credits ?? 0;
  const isAdmin = accountQuery.data?.isAdmin;
  const dailyLimit = accountQuery.data?.profile?.daily_limit ?? 25;
  const usedToday = (accountQuery.data?.logs ?? []).filter((log) => {
    const createdAt = new Date(log.created_at);
    const now = new Date();
    return createdAt.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
  }).length;

  function download() {
    if (!mutation.data) return;
    const blob = new Blob([JSON.stringify(mutation.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lookupdb-${type}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />

        <div className="relative mx-auto max-w-6xl px-5 py-10">
          {/* top bar */}
          <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Console de recherche</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {accountQuery.data?.profile?.display_name ?? "Analyste"} · 1 crédit par requête
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="panel flex items-center gap-2 px-3 py-2 text-sm sm:px-4">
                <History className="size-4 text-primary-glow" />
                <span className="font-mono font-semibold">
                  {mutation.data?.dailyLeft ?? Math.max(0, dailyLimit - usedToday)}/{mutation.data?.dailyLimit ?? dailyLimit}
                </span>
                <span className="text-muted-foreground">aujourd’hui</span>
              </div>
              <div className="panel flex items-center gap-2 px-4 py-2 text-sm">
                <Coins className="size-4 text-primary-glow" />
                <span className="font-mono font-semibold">{credits}</span>
                <span className="text-muted-foreground">crédits</span>
              </div>
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="surface" size="sm">
                    <ShieldCheck /> Admin
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* type selector */}
          <div className="mb-4 grid min-h-11 grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {availableQuery.isPending && (
              <div className="col-span-2 flex h-11 items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Vérification des modules disponibles…
              </div>
            )}
            {visibleTypes.map((t) => {
              const Icon = t.icon;
              const selected = t.id === effectiveType;
              return (
                <Button
                  key={t.id}
                  type="button"
                  variant="surface"
                  onClick={() => {
                    setType(t.id);
                    setFormatError(null);
                  }}
                  className={
                    "h-11 min-w-0 justify-start px-3 text-sm " +
                    (selected
                      ? "border-primary/60 bg-primary/15 text-foreground glow-ring"
                      : "text-muted-foreground hover:border-primary/35 hover:text-foreground")
                  }
                >
                  <Icon className="size-4" />
                  <span className="truncate">{t.label}</span>
                </Button>
              );
            })}
          </div>

          {/* search bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!active) return;
              const check = validateQuery(active.id, query);
              if (!check.ok) {
                setFormatError(check.message ?? "Format invalide.");
                return;
              }
              setFormatError(null);
              mutation.mutate({ type: active.id, query: check.value });
            }}
            className="panel flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-3 px-2">
              <Search className="size-5 shrink-0 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (formatError) setFormatError(null);
                }}
                maxLength={200}
                placeholder={active?.placeholder ?? "Chargement des modules…"}
                className="h-11 border-0 bg-transparent px-0 font-mono text-base shadow-none focus-visible:ring-0"
              />
            </div>

            <Button
              type="submit"
              variant="hero"
              size="lg"
              disabled={mutation.isPending || availableQuery.isPending || !active || query.trim().length < 2}
            >
              {mutation.isPending ? <Loader2 className="animate-spin" /> : <Search />}
              {mutation.isPending ? "Recherche…" : "Lancer"}
            </Button>
          </form>

          {active && (
            <p className="mt-2 px-1 text-xs text-muted-foreground">
              Format attendu — {active.label} : {active.hint} (ex. {active.placeholder})
            </p>
          )}

          {formatError && (
            <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
              <AlertTriangle className="size-4 shrink-0" />
              {formatError}
            </div>
          )}



          {mutation.isError && (
            <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <AlertTriangle className="size-4 shrink-0" />
              {mutation.error instanceof Error ? mutation.error.message : "Recherche impossible."}
            </div>
          )}

          {mutation.isPending && (
            <div className="panel relative mt-6 h-40 overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-primary/25 to-transparent animate-scan" />
              <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
                <div className="font-mono text-sm text-foreground">Interrogation sécurisée en cours</div>
                <div className="text-xs text-muted-foreground">Réponse habituelle en 2 à 15 secondes. Ne fermez pas cette page.</div>
              </div>
            </div>
          )}

          {/* results */}
          {mutation.data && !mutation.isPending && (
            <section className="mt-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                  {mutation.data.records.length} correspondance
                  {mutation.data.records.length > 1 ? "s" : ""}
                  <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">
                    {mutation.data.scannedSources}/{mutation.data.totalSources} source{mutation.data.totalSources > 1 ? "s" : ""} opérationnelle{mutation.data.totalSources > 1 ? "s" : ""}
                  </span>
                </h2>
                <Button variant="surface" size="sm" onClick={download}>
                  <Download /> Export JSON
                </Button>
              </div>

              {mutation.data.records.length === 0 ? (
                <div className="panel p-10 text-center text-muted-foreground">
                  Aucun enregistrement pour cette requête.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {mutation.data.records.map((r: { source: string; category: string; fields: Record<string, string> }, i: number) => (
                    <article key={i} className="panel p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold">LookupDB</div>
                          <div className="font-mono text-xs uppercase text-muted-foreground">
                            {r.category}
                          </div>
                        </div>
                        <span className="rounded-full bg-success/15 px-2.5 py-1 font-mono text-xs text-success">
                          résultat vérifié
                        </span>
                      </div>
                      <dl className="space-y-2 text-sm">
                        {formatFields(r.fields).map((f) => (
                          <div key={f.key} className="grid gap-1 border-b border-border/60 pb-2 last:border-0 sm:grid-cols-[10rem_1fr] sm:gap-3">
                            <dt className="text-xs text-muted-foreground sm:text-sm">{f.label}</dt>
                            <dd className="break-all font-mono">{f.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </article>
                  ))}
                </div>
              )}
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {mutation.data.sourceStatuses.map((source) => (
                  <div key={source.name} className="flex items-start gap-2 rounded-lg border border-border bg-surface/50 px-3 py-2 text-xs">
                    {source.ok ? <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />}
                    <div className="min-w-0">
                      <div className="truncate font-medium">{source.name}</div>
                      <div className="break-words font-mono text-muted-foreground">{source.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* history */}
          {!mutation.data && (accountQuery.data?.logs?.length ?? 0) > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                <History className="size-4" /> Historique récent
              </h2>
              <div className="panel divide-y divide-border/60">
                {accountQuery.data!.logs.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setType(l.search_type as SearchTypeId);
                      setQuery(l.query);
                    }}
                    className="flex w-full items-center justify-between gap-4 px-5 py-3 text-left text-sm transition-colors hover:bg-surface-2/60"
                  >
                    <span className="font-mono">{l.query}</span>
                    <span className="text-xs text-muted-foreground">
                      {l.search_type} · {l.result_count} résultats
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
