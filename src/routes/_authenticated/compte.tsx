import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Award,
  BarChart3,
  Check,
  Coins,
  Download,
  FolderOpen,
  History,
  Loader2,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import { VerifiedAdminBadge } from "@/components/site/AdminStatus";
import { SecurityReferralPanel } from "@/components/account/SecurityReferralPanel";
import { LoyaltyPanel } from "@/components/account/LoyaltyPanel";
import { MemberConnectionsPanel } from "@/components/account/MemberConnectionsPanel";
import { DiscordFootprintPanel } from "@/components/account/DiscordFootprintPanel";
import { ReferralQuickLink } from "@/components/account/ReferralQuickLink";
import { SupportDesk } from "@/components/account/SupportDesk";
import { SEARCH_TYPES } from "@/lib/search-types";
import { getMyAccount } from "@/lib/lookup.functions";
import { privateQueryKey } from "@/lib/account-access";
import { getUserLevel } from "@/lib/loyalty";
import { formatResultsAsCsv, formatResultsAsTxt, triggerDownload, type ExportableRecord } from "@/lib/result-export";
import {
  deleteDossier,
  getAccountStats,
  getHistory,
  getLoyaltyState,
  listDossiers,
  updateDisplayName,
} from "@/lib/account.functions";

export const Route = createFileRoute("/_authenticated/compte")({
  head: () => ({
    meta: [
      { title: "Mon compte — LookupDB" },
      {
        name: "description",
        content: "Statistiques d'utilisation, historique complet et dossiers sauvegardés.",
      },
      { property: "og:title", content: "Mon compte — LookupDB" },
      { property: "og:description", content: "Votre espace analyste LookupDB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

const TYPE_LABEL = new Map(SEARCH_TYPES.map((t) => [t.id as string, t.label]));

function label(type: string) {
  return TYPE_LABEL.get(type) ?? type;
}

type Tab = "apercu" | "historique" | "dossiers" | "securite" | "liaisons" | "support";

function AccountPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("apercu");
  useEffect(() => {
    const joined = window.location.hash;
    if (joined !== "#discord-joined-main" && joined !== "#discord-joined-backup") return;
    setTab("liaisons");
    toast.success(`Adhésion acceptée : ${joined.endsWith("backup") ? "LookupDB Backup" : "LookupDB"}. Termine les éventuelles étapes demandées par Discord.`);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);

  const accountFn = useServerFn(getMyAccount);
  const statsFn = useServerFn(getAccountStats);
  const loyaltyFn = useServerFn(getLoyaltyState);
  const historyFn = useServerFn(getHistory);
  const dossiersFn = useServerFn(listDossiers);
  const deleteFn = useServerFn(deleteDossier);
  const renameFn = useServerFn(updateDisplayName);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  const account = useQuery({ queryKey: privateQueryKey("account", user.id), queryFn: () => accountFn({}) });
  const stats = useQuery({ queryKey: privateQueryKey("account-stats", user.id), queryFn: () => statsFn({}) });
  const loyalty = useQuery({ queryKey: privateQueryKey("loyalty", user.id), queryFn: () => loyaltyFn({}) });
  const history = useQuery({
    queryKey: privateQueryKey("history", user.id, search, typeFilter, page),
    queryFn: () => historyFn({ data: { search, type: typeFilter, page, pageSize: 25 } }),
    enabled: tab === "historique",
  });
  const dossiers = useQuery({
    queryKey: privateQueryKey("dossiers", user.id),
    queryFn: () => dossiersFn({}),
    enabled: tab === "dossiers",
  });

  const removeDossier = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dossiers"] }),
  });

  const rename = useMutation({
    mutationFn: (displayName: string) => renameFn({ data: { displayName } }),
    onSuccess: () => {
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["account"] });
    },
  });

  const profile = account.data?.profile;
  const maxDaily = Math.max(1, ...(stats.data?.daily ?? []).map((d) => d.count));
  const topModule = stats.data?.byType?.[0];
  const userLevel = getUserLevel(loyalty.data?.allTimeSearches ?? stats.data?.total ?? 0);

  function exportHistory() {
    const rows = history.data?.rows ?? [];
    const head = ["date", "module", "requete", "resultats", "credits"];
    const escape = (v: string) => `"${/^[=+\-@]/.test(v) ? "'" + v : v}"`.replace(/\n/g, " ");
    const csv = [
      head.join(","),
      ...rows.map((r) =>
        [
          new Date(r.created_at).toISOString(),
          r.search_type,
          String(r.query).replace(/"/g, '""'),
          String(r.result_count),
          String(r.credits_used),
        ]
          .map(escape)
          .join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `lookupdb-historique-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { id: Tab; label: string; icon: typeof BarChart3 }[] = [
    { id: "apercu", label: "Aperçu", icon: BarChart3 },
    { id: "historique", label: "Historique", icon: History },
    { id: "dossiers", label: "Dossiers", icon: FolderOpen },
    { id: "securite", label: "Parrainage & 2FA", icon: ShieldCheck },
    { id: "liaisons", label: "Discord & Telegram", icon: Sparkles },
    { id: "support", label: "Support", icon: FolderOpen },
  ];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="relative mx-auto max-w-6xl px-5 py-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="section-label">Espace analyste</div>
              {editing ? (
                <form
                  className="mt-2 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (name.trim().length >= 2) rename.mutate(name.trim());
                  }}
                >
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                    className="h-10 w-56"
                    placeholder="Nom affiché"
                  />
                  <Button type="submit" variant="hero" size="sm" disabled={rename.isPending}>
                    {rename.isPending ? <Loader2 className="animate-spin" /> : <Check />}
                  </Button>
                </form>
              ) : (
                <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold tracking-tight">
                  {profile?.display_name ?? "Analyste"}
                  <button
                    type="button"
                    aria-label="Modifier le nom affiché"
                    onClick={() => {
                      setName(profile?.display_name ?? "");
                      setEditing(true);
                    }}
                    className="text-muted-foreground transition-colors hover:text-primary-glow"
                  >
                    <Pencil className="size-4" />
                  </button>
                </h1>
              )}
              {account.data?.isAdmin && <div className="mt-2"><VerifiedAdminBadge /></div>}
              <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-primary-glow">
                  <Award className="size-3" /> Niv. {userLevel.tier} · {userLevel.name}
                </span>
                <span>Formule {profile?.plan ?? "decouverte"} · {profile?.daily_limit ?? 25} recherches / jour</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="panel flex items-center gap-2 px-4 py-2 text-sm">
                <Coins className="size-4 text-primary-glow" />
                <span className="font-mono font-semibold">{profile?.credits ?? 0}</span>
                <span className="text-muted-foreground">crédits</span>
              </div>
              <Link to="/recherche">
                <Button variant="hero" size="sm">
                  <Search /> Nouvelle recherche
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-6"><ReferralQuickLink userId={user.id} /></div>
          <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface/50 p-1.5 sm:grid-cols-3">
            {tabs.map((t) => (
              <Button
                key={t.id}
                type="button"
                variant="ghost"
                aria-pressed={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  tab === t.id
                    ? "bg-primary/15 text-primary-glow"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <t.icon className="size-4" />
                <span className="truncate">{t.label}</span>
              </Button>
            ))}
          </div>

          {tab === "apercu" && (
            <section className="mt-6 animate-fade-in space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Recherches (30 j)", value: stats.data?.total ?? 0, icon: Search },
                  { label: "Crédits dépensés (30 j)", value: stats.data?.creditsSpent ?? 0, icon: Coins },
                  { label: "Module le plus utilisé", value: topModule ? label(topModule.type) : "—", icon: Sparkles },
                  { label: "Taux de réussite", value: `${stats.data?.successRate ?? 0} %`, icon: BarChart3 },
                ].map((card) => (
                  <div key={card.label} className="panel lift p-5">
                    <card.icon className="size-4 text-primary-glow" />
                    <div className="mt-3 truncate font-mono text-2xl font-bold">{card.value}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{card.label}</div>
                  </div>
                ))}
              </div>

              {loyalty.data && <LoyaltyPanel data={loyalty.data} />}

              <div className="panel p-5">
                <h2 className="text-sm font-semibold">Activité des 30 derniers jours</h2>
                <div className="mt-5 flex h-32 items-end gap-1">
                  {(stats.data?.daily ?? []).map((d) => (
                    <div
                      key={d.date}
                      title={`${d.date} — ${d.count} recherche(s)`}
                      className="flex-1 rounded-t bg-primary/30 transition-colors hover:bg-primary/70"
                      style={{ height: `${Math.max(3, (d.count / maxDaily) * 100)}%` }}
                    />
                  ))}
                </div>
              </div>

              <div className="panel p-5">
                <h2 className="text-sm font-semibold">Modules les plus utilisés</h2>
                {(stats.data?.byType ?? []).length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">Aucune recherche pour le moment.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {(stats.data?.byType ?? []).slice(0, 6).map((t) => (
                      <li key={t.type} className="flex items-center gap-3 text-sm">
                        <span className="w-32 shrink-0 truncate">{label(t.type)}</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <span
                            className="block h-full rounded-full bg-primary"
                            style={{
                              width: `${Math.round((t.count / (stats.data?.total || 1)) * 100)}%`,
                            }}
                          />
                        </span>
                        <span className="w-8 text-right font-mono text-xs text-muted-foreground">
                          {t.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {tab === "historique" && (
            <section className="mt-6 animate-fade-in">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Filtrer par requête…"
                  className="h-11 font-mono"
                  maxLength={200}
                />
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setPage(0);
                  }}
                  className="h-11 rounded-lg border border-input bg-surface/60 px-3 text-sm text-foreground"
                >
                  <option value="">Tous les modules</option>
                  {SEARCH_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <Button variant="surface" className="h-11" onClick={exportHistory}>
                  <Download /> CSV
                </Button>
              </div>

              <div className="panel mt-4 divide-y divide-border/60">
                {history.isPending && (
                  <div className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Chargement…
                  </div>
                )}
                {history.data?.rows.length === 0 && (
                  <div className="px-5 py-10 text-center text-sm text-muted-foreground">
                    Aucune recherche trouvée.
                  </div>
                )}
                {(history.data?.rows ?? []).map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-mono">{row.query}</div>
                      <div className="text-xs text-muted-foreground">
                        {label(row.search_type)} · {new Date(row.created_at).toLocaleString("fr-FR")}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-full px-2.5 py-1 font-mono text-xs ${
                          row.result_count > 0
                            ? "bg-success/15 text-success"
                            : "bg-surface-2 text-muted-foreground"
                        }`}
                      >
                        {row.result_count} rés.
                      </span>
                      <Link
                        to="/recherche"
                        search={{ type: row.search_type, q: row.query }}
                        className="text-xs font-medium text-primary-glow hover:underline"
                      >
                        Relancer
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {(history.data?.total ?? 0) > 25 && (
                <div className="mt-4 flex items-center justify-between text-sm">
                  <Button
                    variant="surface"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Précédent
                  </Button>
                  <span className="font-mono text-xs text-muted-foreground">
                    {page + 1} / {Math.ceil((history.data?.total ?? 1) / 25)}
                  </span>
                  <Button
                    variant="surface"
                    size="sm"
                    disabled={(page + 1) * 25 >= (history.data?.total ?? 0)}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Suivant
                  </Button>
                </div>
              )}
            </section>
          )}

          {tab === "dossiers" && (
            <section className="mt-6 animate-fade-in">
              {dossiers.isPending && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Chargement…
                </div>
              )}
              {dossiers.data?.length === 0 && (
                <div className="panel p-10 text-center text-sm text-muted-foreground">
                  Aucun dossier sauvegardé. Depuis la console, cliquez sur « Sauvegarder » après une
                  recherche.
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                {(dossiers.data ?? []).map((d) => (
                  <article key={d.id} className="panel lift p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{d.title}</h3>
                        <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                          {label(d.search_type)} · {d.query}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Supprimer le dossier"
                        onClick={() => removeDossier.mutate(d.id)}
                        className="text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-mono">{d.result_count} enregistrement(s)</span>
                      <span>{new Date(d.created_at).toLocaleDateString("fr-FR")}</span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <Button
                        variant="surface"
                        size="sm"
                        onClick={() => {
                          const payload = d.payload as { records?: ExportableRecord[] } | null;
                          const recs = Array.isArray(payload?.records) ? payload.records : [];
                          const txt = formatResultsAsTxt({
                            query: d.query,
                            searchType: label(d.search_type),
                            records: recs,
                            createdAt: d.created_at,
                          });
                          triggerDownload(txt, `dossier-${d.query}.txt`, "text/plain;charset=utf-8");
                        }}
                      >
                        <Download /> TXT
                      </Button>
                      <Button
                        variant="surface"
                        size="sm"
                        onClick={() => {
                          const payload = d.payload as { records?: ExportableRecord[] } | null;
                          const recs = Array.isArray(payload?.records) ? payload.records : [];
                          triggerDownload(formatResultsAsCsv(recs), `dossier-${d.query}.csv`, "text/csv;charset=utf-8");
                        }}
                      >
                        <Download /> CSV
                      </Button>
                      <Button
                        variant="surface"
                        size="sm"
                        onClick={() => {
                          triggerDownload(
                            JSON.stringify(d.payload, null, 2),
                            `dossier-${d.query}.json`,
                            "application/json",
                          );
                        }}
                      >
                        <Download /> JSON
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {tab === "securite" && <SecurityReferralPanel userId={user.id} />}
          {tab === "liaisons" && <><MemberConnectionsPanel userId={user.id} /><DiscordFootprintPanel userId={user.id} /></>}
          {tab === "support" && <SupportDesk userId={user.id} />}
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
