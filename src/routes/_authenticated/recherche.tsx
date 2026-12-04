import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Gift,
  History,
  Loader2,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DISCORD_URL, DiscordIcon, SiteHeader } from "@/components/site/SiteHeader";
import { SEARCH_CATEGORIES, SEARCH_TYPES, type SearchCategoryId, type SearchTypeId } from "@/lib/search-types";
import { getAvailableTypes, getMyAccount, runLookup } from "@/lib/lookup.functions";
import { claimDailyStreak, getLoyaltyState, saveDossier, setFavoriteModules } from "@/lib/account.functions";
import { formatFields, groupFields } from "@/lib/field-labels";
import { validateQuery } from "@/lib/query-validation";
import { privateQueryKey } from "@/lib/account-access";
import { formatResultsAsCsv, formatResultsAsTxt, triggerDownload } from "@/lib/result-export";
import { DiscordV2Panel } from "@/components/search/DiscordV2Panel";

export const Route = createFileRoute("/_authenticated/recherche")({
  validateSearch: z.object({
    type: z.string().max(40).optional(),
    q: z.string().max(200).optional(),
  }),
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

type ResultRecord = { source: string; category: string; fields: Record<string, string> };

function SearchConsole() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const params = Route.useSearch();
  const account = useServerFn(getMyAccount);
  const lookup = useServerFn(runLookup);
  const save = useServerFn(saveDossier);
  const loyaltyFn = useServerFn(getLoyaltyState);
  const saveFavsFn = useServerFn(setFavoriteModules);
  const claimStreakFn = useServerFn(claimDailyStreak);

  const [type, setType] = useState<SearchTypeId>((params.type as SearchTypeId) ?? "identite");
  const [category, setCategory] = useState<SearchCategoryId>("all");
  const [query, setQuery] = useState(params.q ?? "");
  const [formatError, setFormatError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (params.type) setType(params.type as SearchTypeId);
    if (params.q) setQuery(params.q);
  }, [params.type, params.q]);

  const accountQuery = useQuery({ queryKey: privateQueryKey("account", user.id), queryFn: () => account({}) });
  const loyaltyQuery = useQuery({ queryKey: privateQueryKey("loyalty", user.id), queryFn: () => loyaltyFn({}) });
  const availableFn = useServerFn(getAvailableTypes);
  const availableQuery = useQuery({ queryKey: ["available-types"], queryFn: () => availableFn({}) });
  const availableTypes = availableQuery.data;
  const visibleTypes = availableTypes
    ? SEARCH_TYPES.filter((t) => availableTypes.includes(t.id))
    : [];
  const favoriteIds = loyaltyQuery.data?.favoriteModules ?? [];
  const favoriteSet = new Set(favoriteIds);
  const pinnedTypes = visibleTypes.filter((t) => favoriteSet.has(t.id));
  const moduleNeedle = moduleFilter.trim().toLowerCase();
  const displayedTypes = visibleTypes.filter(
    (t) =>
      (category === "all" || t.category === category) &&
      (!moduleNeedle || t.label.toLowerCase().includes(moduleNeedle)),
  );
  const namedCategories = SEARCH_CATEGORIES.filter((c) => c.id !== "all");
  const moduleGroups =
    category === "all" && !moduleNeedle
      ? [
          {
            id: "general",
            label: "Général",
            items: displayedTypes.filter((t) => !namedCategories.some((c) => c.id === t.category)),
          },
          ...namedCategories.map((c) => ({
            id: c.id as string,
            label: c.label,
            items: displayedTypes.filter((t) => t.category === c.id),
          })),
        ].filter((g) => g.items.length > 0)
      : [{ id: "flat", label: "", items: displayedTypes }];

  const favMutation = useMutation({
    mutationFn: (modules: string[]) => saveFavsFn({ data: { modules } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["loyalty"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Mise à jour des favoris impossible."),
  });

  const streakMutation = useMutation({
    mutationFn: () => claimStreakFn({}),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["loyalty"] });
      queryClient.invalidateQueries({ queryKey: ["account"] });
      if (!res.alreadyClaimed) {
        toast.success(`+${res.bonusAwarded} crédit${res.bonusAwarded > 1 ? "s" : ""} offert${res.bonusAwarded > 1 ? "s" : ""} ! Série : ${res.currentStreak} j.`);
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Bonus indisponible."),
  });

  function selectModule(id: SearchTypeId) {
    setType(id);
    setFormatError(null);
    const input = inputRef.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function toggleFavorite(id: string) {
    const next = favoriteSet.has(id)
      ? favoriteIds.filter((m) => m !== id)
      : [...favoriteIds, id].slice(0, 12);
    favMutation.mutate(next);
  }

  const mutation = useMutation({
    mutationFn: (vars: { type: SearchTypeId; query: string }) => lookup({ data: vars }),
    onSuccess: () => {
      setFilter("");
      queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["available-types"] }),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const d = mutation.data;
      if (!d) throw new Error("Aucune recherche à sauvegarder.");
      return save({
        data: {
          title: `${d.query} — ${d.type}`,
          searchType: d.type,
          query: d.query,
          resultCount: d.records.length,
          payload: d,
          notes: "",
        },
      });
    },
    onSuccess: () => {
      toast.success("Dossier sauvegardé dans votre compte.");
      queryClient.invalidateQueries({ queryKey: ["dossiers"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Sauvegarde impossible."),
  });

  const effectiveType = visibleTypes.some((t) => t.id === type) ? type : (visibleTypes[0]?.id ?? type);
  const active = visibleTypes.find((t) => t.id === effectiveType);
  const credits = accountQuery.data?.profile?.credits ?? 0;
  const isAdmin = accountQuery.data?.isAdmin;
  const dailyLimit = accountQuery.data?.profile?.daily_limit ?? 25;
  const usedToday = (accountQuery.data?.logs ?? []).filter((log) => {
    const createdAt = new Date(log.created_at);
    return createdAt.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
  }).length;

  const records = (mutation.data?.records ?? []) as ResultRecord[];
  const filtered = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return records;
    return records.filter((r) =>
      Object.entries(r.fields).some(([k, v]) =>
        `${k} ${v}`.toLowerCase().includes(needle),
      ),
    );
  }, [records, filter]);

  function download(format: "json" | "csv" | "txt") {
    if (!mutation.data) return;
    const baseName = `lookupdb-${mutation.data.type}-${Date.now()}`;
    if (format === "json") {
      triggerDownload(JSON.stringify(mutation.data, null, 2), `${baseName}.json`, "application/json");
    } else if (format === "txt") {
      const txt = formatResultsAsTxt({
        query: mutation.data.query,
        searchType: active?.label ?? mutation.data.type,
        records: filtered,
      });
      triggerDownload(txt, `${baseName}.txt`, "text/plain;charset=utf-8");
    } else {
      triggerDownload(formatResultsAsCsv(filtered), `${baseName}.csv`, "text/csv;charset=utf-8");
    }
  }

  function copyRecord(record: ResultRecord) {
    const text = formatFields(record.fields)
      .map((f) => `${f.label}: ${f.value}`)
      .join("\n");
    navigator.clipboard?.writeText(text).then(
      () => toast.success("Fiche copiée."),
      () => toast.error("Copie impossible."),
    );
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />

        <div className="relative mx-auto max-w-6xl px-4 pb-28 pt-8 sm:px-5 sm:pb-10 sm:pt-10">
          <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="section-label">Console v2</div>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">Recherche</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {accountQuery.data?.profile?.display_name ?? "Analyste"} · Modules standards : 1 crédit par requête
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="panel flex items-center gap-2 px-3 py-2 text-sm sm:px-4">
                <History className="size-4 text-primary-glow" />
                <span className="font-mono font-semibold">
                  {mutation.data?.dailyLeft ?? Math.max(0, dailyLimit - usedToday)}/
                  {mutation.data?.dailyLimit ?? dailyLimit}
                </span>
                <span className="text-muted-foreground">aujourd’hui</span>
              </div>
              <div className="panel flex items-center gap-2 px-4 py-2 text-sm">
                <Coins className="size-4 text-primary-glow" />
                <span className="font-mono font-semibold">{credits}</span>
                <span className="text-muted-foreground">crédits</span>
              </div>
              {loyaltyQuery.data && !loyaltyQuery.data.claimedToday && (
                <Button
                  variant="hero"
                  size="sm"
                  disabled={streakMutation.isPending}
                  onClick={() => streakMutation.mutate()}
                >
                  {streakMutation.isPending ? <Loader2 className="animate-spin" /> : <Gift />}
                  Bonus du jour
                </Button>
              )}
              <Link to="/compte">
                <Button variant="surface" size="sm">
                  <FolderOpen /> Mon compte
                </Button>
              </Link>
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="surface" size="sm">
                    <ShieldCheck /> Admin
                  </Button>
                </Link>
              )}
            </div>
          </div>

          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-surface/60 px-3.5 py-2.5 transition-colors hover:border-primary/60 hover:bg-surface"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-glow ring-1 ring-primary/30">
                <DiscordIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground sm:text-sm">Discord officiel LookupDB</p>
                <p className="truncate text-[11px] text-muted-foreground">Statut des modules, support et +5 crédits à 20h</p>
              </div>
            </div>
            <span className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
              Rejoindre ↗
            </span>
          </a>

          <DiscordV2Panel key={user.id} userId={user.id} />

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
            className="panel relative flex flex-col gap-3 p-3 hairline-top sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-3 px-2">
              {active ? (
                <span className={`module-logo size-8 ${active.brandClass}`}>
                  <active.icon className="size-4" />
                </span>
              ) : (
                <Search className="size-5 shrink-0 text-muted-foreground" />
              )}
              <Input
                ref={inputRef}
                aria-label="Votre recherche"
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
              disabled={
                mutation.isPending || availableQuery.isPending || !active || query.trim().length < 2
              }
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

          {/* modules */}
          <div className="mt-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="section-label">Modules</div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {availableQuery.isPending
                    ? "Vérification des modules…"
                    : `${visibleTypes.length} modules disponibles`}
                  {active && (
                    <>
                      {" · "}actif : <strong className="text-foreground">{active.label}</strong>
                    </>
                  )}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  maxLength={40}
                  aria-label="Filtrer les modules"
                  placeholder="Filtrer les modules…"
                  className="h-10 bg-surface/60 pl-9 pr-9"
                />
                {moduleFilter && (
                  <button
                    type="button"
                    aria-label="Effacer le filtre"
                    onClick={() => setModuleFilter("")}
                    className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {SEARCH_CATEGORIES.map((cat) => {
                const count =
                  cat.id === "all"
                    ? visibleTypes.length
                    : visibleTypes.filter((t) => t.category === cat.id).length;
                const isCurrent = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isCurrent}
                    onClick={() => setCategory(cat.id)}
                    className={
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors " +
                      (isCurrent
                        ? "border-primary/60 bg-primary text-primary-foreground"
                        : "border-border/70 bg-surface/60 text-muted-foreground hover:border-primary/40 hover:text-foreground")
                    }
                  >
                    <span>{cat.label}</span>
                    {!availableQuery.isPending && (
                      <span className={`font-mono text-[10px] ${isCurrent ? "opacity-80" : "text-muted-foreground"}`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {pinnedTypes.length > 0 && !moduleNeedle && (
              <div className="rounded-xl border border-primary/25 bg-surface/40 p-3">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary-glow">
                  <Star className="size-3.5 fill-current" /> Modules favoris ({pinnedTypes.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {pinnedTypes.map((t) => {
                    const Icon = t.icon;
                    const selected = t.id === effectiveType;
                    return (
                      <button
                        key={`fav-${t.id}`}
                        type="button"
                        onClick={() => selectModule(t.id)}
                        className={
                          "inline-flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all " +
                          (selected
                            ? "border-primary/70 bg-surface-2 text-foreground glow-ring"
                            : "border-border/70 bg-card/80 text-muted-foreground hover:border-primary/40 hover:text-foreground")
                        }
                      >
                        <span className={`module-logo size-5 ${t.brandClass}`}>
                          <Icon className="size-3" />
                        </span>
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {availableQuery.isPending && (
              <div className="flex h-12 items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Vérification des modules disponibles…
              </div>
            )}

            {!availableQuery.isPending && displayedTypes.length === 0 && (
              <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                Aucun module ne correspond.
                <button
                  type="button"
                  onClick={() => {
                    setModuleFilter("");
                    setCategory("all");
                  }}
                  className="ml-1 font-semibold text-foreground underline underline-offset-4"
                >
                  Tout afficher
                </button>
              </div>
            )}

            {moduleGroups.map((group) => (
              <section key={group.id} aria-label={group.label || "Modules"}>
                {group.label && (
                  <div className="mb-2 flex items-center gap-3">
                    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </h2>
                    <span className="font-mono text-[10px] text-muted-foreground">{group.items.length}</span>
                    <span className="h-px flex-1 bg-border/70" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {group.items.map((t) => {
                    const Icon = t.icon;
                    const selected = t.id === effectiveType;
                    const isFav = favoriteSet.has(t.id);
                    return (
                      <div
                        key={t.id}
                        className={
                          "group relative flex h-14 min-w-0 items-center rounded-xl border transition-all " +
                          (selected
                            ? "border-primary/70 bg-surface-2 text-foreground glow-ring"
                            : "border-border/70 bg-card/80 text-muted-foreground hover:border-primary/40 hover:bg-surface hover:text-foreground")
                        }
                      >
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => selectModule(t.id)}
                          className="flex h-full min-w-0 flex-1 items-center gap-2.5 pl-2.5 text-left text-sm font-medium"
                        >
                          <span className={`module-logo size-8 ${t.brandClass} group-hover:scale-105`}>
                            <Icon className="size-4" />
                          </span>
                          <span className="truncate">{t.label}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={isFav ? `Retirer ${t.label} des favoris` : `Épingler ${t.label} en favori`}
                          onClick={() => toggleFavorite(t.id)}
                          className={
                            "mr-1 grid size-8 shrink-0 place-items-center rounded-md transition-colors " +
                            (isFav
                              ? "text-warning"
                              : "text-muted-foreground/40 hover:text-warning group-hover:text-muted-foreground")
                          }
                        >
                          <Star className={`size-3.5 ${isFav ? "fill-current" : ""}`} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>


          {mutation.isPending && (
            <div className="panel relative mt-6 h-40 overflow-hidden">
              <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-primary/25 to-transparent animate-scan" />
              <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
                <div className="font-mono text-sm text-foreground">Interrogation sécurisée en cours</div>
                <div className="text-xs text-muted-foreground">
                  Réponse habituelle en 2 à 15 secondes. Ne fermez pas cette page.
                </div>
              </div>
            </div>
          )}

          {/* results */}
          {mutation.data && !mutation.isPending && (
            <section className="mt-8 animate-fade-in">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                  {filtered.length} correspondance{filtered.length > 1 ? "s" : ""}
                  <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">
                    {mutation.data.scannedSources}/{mutation.data.totalSources} source
                    {mutation.data.totalSources > 1 ? "s" : ""} opérationnelle
                    {mutation.data.totalSources > 1 ? "s" : ""}
                  </span>
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="surface"
                    size="sm"
                    disabled={saveMutation.isPending || records.length === 0}
                    onClick={() => saveMutation.mutate()}
                  >
                    {saveMutation.isPending ? <Loader2 className="animate-spin" /> : <Save />}
                    Sauvegarder
                  </Button>
                  <Button variant="surface" size="sm" onClick={() => download("txt")}>
                    <FileText /> TXT
                  </Button>
                  <Button variant="surface" size="sm" onClick={() => download("csv")}>
                    <Download /> CSV
                  </Button>
                  <Button variant="surface" size="sm" onClick={() => download("json")}>
                    <Download /> JSON
                  </Button>
                </div>
              </div>

              {records.length > 1 && (
                <div className="mb-4 flex items-center gap-3 rounded-lg border border-border bg-surface/50 px-3">
                  <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" />
                  <Input
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Filtrer les résultats (nom, ville, opérateur…)"
                    className="h-11 border-0 bg-transparent px-0 font-mono text-sm shadow-none focus-visible:ring-0"
                  />
                </div>
              )}

              {filtered.length === 0 ? (
                <div className="panel p-10 text-center text-muted-foreground">
                  {records.length === 0
                    ? "Aucun enregistrement pour cette requête."
                    : "Aucun résultat ne correspond à ce filtre."}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {filtered.map((r, i) => (
                    <article key={i} className="panel lift p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold">LookupDB</div>
                          <div className="font-mono text-xs uppercase text-muted-foreground">
                            {r.category}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-success/15 px-2.5 py-1 font-mono text-xs text-success">
                            vérifié
                          </span>
                          <button
                            type="button"
                            aria-label="Copier la fiche"
                            onClick={() => copyRecord(r)}
                            className="text-muted-foreground transition-colors hover:text-primary-glow"
                          >
                            <Copy className="size-4" />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-4 text-sm">
                        {groupFields(r.fields).map((g, gi) => (
                          <div key={gi} className={g.title ? "result-group rounded-lg border border-border/60 bg-surface/40 p-3" : ""} style={{ animationDelay: `${Math.min(gi, 12) * 60}ms` }}>
                            {g.title && (
                              <div className="mb-2 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-primary-glow">
                                <span className="inline-block size-1.5 rounded-full bg-primary-glow" />
                                {g.title}
                              </div>
                            )}
                            <dl className="space-y-2">
                              {g.items.map((f) => (
                                <div
                                  key={f.key}
                                  className="grid gap-1 border-b border-border/60 pb-2 last:border-0 sm:grid-cols-[10rem_1fr] sm:gap-3"
                                >
                                  <dt className="text-xs text-muted-foreground sm:text-sm">{f.label}</dt>
                                  <dd className="whitespace-pre-wrap break-words font-mono">{f.value}</dd>
                                </div>
                              ))}
                            </dl>
                          </div>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {mutation.data.sourceStatuses.map((source) => (
                  <div
                    key={source.name}
                    className="flex items-start gap-2 rounded-lg border border-border bg-surface/50 px-3 py-2 text-xs"
                  >
                    {source.ok ? (
                      <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
                    ) : (
                      <XCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                    )}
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
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                  <History className="size-4" /> Historique récent
                </h2>
                <Link to="/compte" className="text-xs font-medium text-primary-glow hover:underline">
                  Tout voir
                </Link>
              </div>
              <div className="panel divide-y divide-border/60">
                {(accountQuery.data?.logs ?? []).slice(0, 10).map((l) => (
                  <Button
                    key={l.id}
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setType(l.search_type as SearchTypeId);
                      setQuery(l.query);
                    }}
                    className="flex h-auto w-full items-center justify-between gap-4 rounded-none px-5 py-3 text-left text-sm transition-colors hover:bg-surface-2/60"
                  >
                    <span className="min-w-0 truncate font-mono">{l.query}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {l.search_type} · {l.result_count} résultats
                    </span>
                  </Button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
