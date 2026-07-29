import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Activity, Ban, Coins, Database, Loader2, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ConnectorsPanel } from "@/components/admin/ConnectorsPanel";
import { getAdminOverview, setUserBanned, setUserCredits, toggleSource } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Espace admin — LookupDB" },
      { name: "description", content: "Gestion des utilisateurs, crédits, sources et journaux LookupDB." },
      { property: "og:title", content: "Espace admin — LookupDB" },
      { property: "og:description", content: "Administration de la plateforme LookupDB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const queryClient = useQueryClient();
  const overview = useServerFn(getAdminOverview);
  const ban = useServerFn(setUserBanned);
  const credits = useServerFn(setUserCredits);
  const flipSource = useServerFn(toggleSource);
  const [tab, setTab] = useState<"users" | "connectors" | "sources" | "logs">("users");

  const q = useQuery({ queryKey: ["admin"], queryFn: () => overview({}), retry: false });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  const banMutation = useMutation({
    mutationFn: (v: { userId: string; banned: boolean }) => ban({ data: v }),
    onSuccess: invalidate,
  });
  const creditsMutation = useMutation({
    mutationFn: (v: { userId: string; credits: number }) => credits({ data: v }),
    onSuccess: invalidate,
  });
  const sourceMutation = useMutation({
    mutationFn: (v: { id: string; active: boolean }) => flipSource({ data: v }),
    onSuccess: invalidate,
  });

  if (q.isLoading) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <div className="flex items-center justify-center py-32 text-muted-foreground">
          <Loader2 className="mr-2 animate-spin" /> Chargement…
        </div>
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <div className="mx-auto max-w-md px-5 py-32 text-center">
          <ShieldCheck className="mx-auto mb-4 size-10 text-destructive" />
          <h1 className="text-2xl font-bold">Accès refusé</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Cet espace est réservé aux administrateurs.
          </p>
          <Link to="/recherche" className="mt-6 inline-block">
            <Button variant="surface">Retour à la recherche</Button>
          </Link>
        </div>
      </div>
    );
  }

  const data = q.data!;
  const stats = [
    { icon: Users, label: "Utilisateurs", value: data.stats.totalUsers },
    { icon: Activity, label: "Recherches", value: data.stats.totalSearches },
    { icon: Coins, label: "Crédits consommés", value: data.stats.creditsSpent },
    { icon: Ban, label: "Comptes suspendus", value: data.stats.banned },
  ];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop" />
        <div className="relative mx-auto max-w-6xl px-5 py-10">
          <h1 className="text-3xl font-bold tracking-tight">Espace administrateur</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pilotage des comptes, crédits, sources et journaux d'activité.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="panel p-5">
                  <Icon className="mb-3 size-5 text-primary-glow" />
                  <div className="text-2xl font-bold">{s.value}</div>
                  <div className="mt-0.5 text-xs uppercase tracking-wider text-muted-foreground">
                    {s.label}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex gap-2">
            {(
              [
                ["users", "Utilisateurs"],
                ["connectors", "Connecteurs API"],
                ["sources", "Sources"],
                ["logs", "Journaux"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={
                  "rounded-lg border px-4 py-2 text-sm font-medium transition-all " +
                  (tab === id
                    ? "border-primary/60 bg-primary/15 text-foreground"
                    : "border-border bg-surface/60 text-muted-foreground hover:text-foreground")
                }
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "users" && (
            <div className="panel mt-4 divide-y divide-border/60">
              {data.users.map((u) => (
                <UserRow
                  key={u.id}
                  user={u}
                  onBan={(banned) => banMutation.mutate({ userId: u.id, banned })}
                  onCredits={(c) => creditsMutation.mutate({ userId: u.id, credits: c })}
                />
              ))}
            </div>
          )}

          {tab === "connectors" && <ConnectorsPanel />}

          {tab === "sources" && (
            <div className="panel mt-4 divide-y divide-border/60">
              {data.sources.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <Database className="size-4 text-muted-foreground" />
                    <div>
                      <div className="text-sm font-medium">{s.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {s.category} · {Number(s.entries_count ?? 0).toLocaleString("fr-FR")} entrées
                      </div>
                    </div>
                  </div>
                  <Switch
                    checked={!!s.active}
                    onCheckedChange={(v) => sourceMutation.mutate({ id: s.id, active: v })}
                  />
                </div>
              ))}
            </div>
          )}

          {tab === "logs" && (
            <div className="panel mt-4 divide-y divide-border/60">
              {data.logs.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                  <span className="font-mono">{l.query}</span>
                  <span className="text-xs text-muted-foreground">
                    {l.search_type} · {l.result_count} rés. ·{" "}
                    {new Date(l.created_at).toLocaleString("fr-FR")}
                  </span>
                </div>
              ))}
              {data.logs.length === 0 && (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Aucune recherche enregistrée.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function UserRow({
  user,
  onBan,
  onCredits,
}: {
  user: { id: string; email: string | null; display_name: string | null; credits: number; banned: boolean };
  onBan: (banned: boolean) => void;
  onCredits: (credits: number) => void;
}) {
  const [value, setValue] = useState(String(user.credits));

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">
          {user.display_name ?? "—"}
          {user.banned && (
            <span className="ml-2 rounded-full bg-destructive/15 px-2 py-0.5 text-xs text-destructive">
              suspendu
            </span>
          )}
        </div>
        <div className="truncate font-mono text-xs text-muted-foreground">{user.email ?? user.id}</div>
      </div>
      <div className="flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          className="h-9 w-24 font-mono"
          aria-label="Crédits"
        />
        <Button variant="surface" size="sm" onClick={() => onCredits(Number(value || 0))}>
          Appliquer
        </Button>
        <Button
          variant={user.banned ? "surface" : "destructive"}
          size="sm"
          onClick={() => onBan(!user.banned)}
        >
          {user.banned ? "Réactiver" : "Suspendre"}
        </Button>
      </div>
    </div>
  );
}
