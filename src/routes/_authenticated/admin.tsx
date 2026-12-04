import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Activity,
  Ban,
  BarChart3,
  Bot,
  Coins,
  CreditCard,
  Database,
  Globe,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Megaphone,
  Plug,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trophy,
  UserPlus,
  Users,
  Search,
  Clock,
  User as UserIcon,
  Crown,
  Filter,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ConnectorsPanel } from "@/components/admin/ConnectorsPanel";
import { AnalyticsPanel } from "@/components/admin/AnalyticsPanel";
import { TrafficPanel } from "@/components/admin/TrafficPanel";
import { SignupsPanel } from "@/components/admin/SignupsPanel";
import { MaintenancePanel } from "@/components/admin/MaintenancePanel";
import { ActionCenterPanel } from "@/components/admin/ActionCenterPanel";
import { OverviewPanel } from "@/components/admin/OverviewPanel";
import { ApiKeysPanel } from "@/components/admin/ApiKeysPanel";
import { PaymentsPanel } from "@/components/admin/PaymentsPanel";
import { SecurityPanel, TelegramPanel, LeaderboardPanel } from "@/components/admin/InsightsPanels";
import { UserDetailDialog } from "@/components/admin/UserDetailDialog";
import { AnnouncementsPanel } from "@/components/admin/AnnouncementsPanel";
import { SupportDesk } from "@/components/account/SupportDesk";
import { CreditGiftDialog, CreditGiftHistory } from "@/components/admin/CreditGiftDialog";
import { ReviewsPanel } from "@/components/admin/ReviewsPanel";
import { DiscordV2AdminPanel } from "@/components/admin/DiscordV2AdminPanel";

import {
  getAdminOverview,
  listUserRoles,
  setUserBanned,
  setUserCredits,
  setUserRole,
  toggleSource,
  updateUserPlan,
} from "@/lib/admin.functions";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

const PLANS = ["decouverte", "starter", "pro", "illimite"] as const;

type AdminTab =
  | "actions"
  | "overview"
  | "analytics"
  | "traffic"
  | "signups"
  | "users"
  | "connectors"
  | "discord-v2"
  | "sources"
  | "logs"
  | "maintenance"
  | "announcements"
  | "security"
  | "telegram"
  | "leaderboard"
  | "apikeys"
  | "payments"
  | "tickets"
  | "gifts"
  | "reviews";

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    title: "Pilotage",
    items: [
      { id: "actions", label: "Centre d'actions", icon: ShieldCheck },
      { id: "overview", label: "Supervision", icon: LayoutDashboard },
      { id: "analytics", label: "Statistiques", icon: BarChart3 },
      { id: "traffic", label: "Audience du site", icon: Globe },
      { id: "leaderboard", label: "Classement", icon: Trophy },
    ],
  },
  {
    title: "Membres & Revenus",
    items: [
      { id: "users", label: "Utilisateurs", icon: Users },
      { id: "signups", label: "Inscriptions", icon: UserPlus },
      { id: "payments", label: "Paiements & Alertes", icon: CreditCard },
      { id: "tickets", label: "Tickets privés", icon: ScrollText },
      { id: "gifts", label: "Cadeaux de crédits", icon: Coins },
      { id: "reviews", label: "Avis membres", icon: Star },
    ],
  },
  {
    title: "Infrastructure",
    items: [
      { id: "connectors", label: "Passerelles API", icon: Plug },
      { id: "discord-v2", label: "Discord V2", icon: ShieldCheck },
      { id: "sources", label: "Bases de données", icon: Database },
      { id: "apikeys", label: "Clés API", icon: KeyRound },
      { id: "telegram", label: "Bot Telegram", icon: Bot },
    ],
  },
  {
    title: "Sécurité & Site",
    items: [
      { id: "security", label: "Sécurité", icon: ShieldAlert },
      { id: "logs", label: "Journal d'activité", icon: ScrollText },
      { id: "announcements", label: "Annonces", icon: Megaphone },
      { id: "maintenance", label: "Maintenance", icon: Wrench },
    ],
  },
];

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Console d'administration — LookupDB" },
      { name: "description", content: "Gestion des utilisateurs, crédits, sources et journaux LookupDB." },
      { property: "og:title", content: "Console d'administration — LookupDB" },
      { property: "og:description", content: "Administration de la plateforme LookupDB." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user } = Route.useRouteContext();
  const [giftUser, setGiftUser] = useState<{ id: string; name: string } | null>(null);
  const queryClient = useQueryClient();
  const overview = useServerFn(getAdminOverview);
  const rolesFn = useServerFn(listUserRoles);
  const ban = useServerFn(setUserBanned);
  const credits = useServerFn(setUserCredits);
  const flipSource = useServerFn(toggleSource);
  const roleFn = useServerFn(setUserRole);
  const planFn = useServerFn(updateUserPlan);
  const [tab, setTab] = useState<AdminTab>("actions");
  const [detailUser, setDetailUser] = useState<string | null>(null);

  const [userFilter, setUserFilter] = useState("");
  const [onlyBanned, setOnlyBanned] = useState(false);
  const [logFilter, setLogFilter] = useState("");

  const q = useQuery({ queryKey: ["admin"], queryFn: () => overview({}), retry: false });
  const rolesQ = useQuery({ queryKey: ["admin-roles"], queryFn: () => rolesFn({}), retry: false });
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin"] });
    queryClient.invalidateQueries({ queryKey: ["admin-roles"] });
    queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
  };

  const banMutation = useMutation({
    mutationFn: (v: { userId: string; banned: boolean }) => ban({ data: v }),
    onSuccess: () => { toast.success("Statut du compte mis à jour"); invalidate(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const creditsMutation = useMutation({
    mutationFn: (v: { userId: string; credits: number }) => credits({ data: v }),
    onSuccess: () => {
      toast.success("Crédits mis à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const sourceMutation = useMutation({
    mutationFn: (v: { id: string; active: boolean }) => flipSource({ data: v }),
    onSuccess: invalidate,
  });
  const roleMutation = useMutation({
    mutationFn: (v: { userId: string; grant: boolean }) =>
      roleFn({ data: { userId: v.userId, role: "admin", grant: v.grant } }),
    onSuccess: () => {
      toast.success("Rôle mis à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const planMutation = useMutation({
    mutationFn: (v: { userId: string; plan?: string; dailyLimit?: number }) => planFn({ data: v as never }),
    onSuccess: () => {
      toast.success("Offre mise à jour");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const adminIds = useMemo(
    () => new Set((rolesQ.data ?? []).filter((r) => r.role === "admin").map((r) => r.user_id)),
    [rolesQ.data],
  );

  const filteredUsers = useMemo(() => {
    const term = userFilter.trim().toLowerCase();
    return (q.data?.users ?? []).filter((u) => {
      if (onlyBanned && !u.banned) return false;
      if (!term) return true;
      return `${u.email ?? ""} ${u.display_name ?? ""} ${u.plan ?? ""}`.toLowerCase().includes(term);
    });
  }, [q.data, userFilter, onlyBanned]);

  const filteredLogs = useMemo(() => {
    const term = logFilter.trim().toLowerCase();
    if (!term) return q.data?.logs ?? [];
    return (q.data?.logs ?? []).filter((l) =>
      `${l.query} ${l.search_type} ${l.actorName} ${l.actorEmail ?? ""}`.toLowerCase().includes(term),
    );
  }, [q.data, logFilter]);


  if (q.isLoading) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <div className="flex items-center justify-center py-32 text-muted-foreground">
          <Loader2 className="mr-2 animate-spin" /> Chargement de la console…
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
          <h1 className="text-2xl font-bold">Accès Restreint</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Privilèges insuffisants pour accéder à l'interface d'administration.
          </p>
          <Link to="/recherche" className="mt-6 inline-block">
            <Button variant="surface">Retour au tableau de bord</Button>
          </Link>
        </div>
      </div>
    );
  }

  const data = q.data;
  if (!data) return null;
  const stats = [
    { icon: Users, label: "Utilisateurs", value: data.stats.totalUsers.toLocaleString("fr-FR"), tone: "text-foreground" },
    { icon: Activity, label: "Requêtes totales", value: data.stats.totalSearches.toLocaleString("fr-FR"), tone: "text-success" },
    { icon: Coins, label: "Crédits utilisés", value: `${data.stats.creditsSpent.toLocaleString("fr-FR")} pts`, tone: "text-warning" },
    { icon: Ban, label: "Suspensions", value: data.stats.banned.toLocaleString("fr-FR"), tone: "text-destructive" },
  ];
  const activeMeta = NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === tab);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="relative">
        <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-40" />
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <div className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-success/35 bg-success/10 px-3 py-1 font-mono text-[11px] font-semibold text-success">
                <ShieldCheck className="size-3.5" /> CONSOLE ADMIN V4
              </div>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {activeMeta?.label ?? "Console Admin"}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                Pilotage temps réel : membres, paiements, passerelles API, sécurité et bot Telegram.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="surface"
                size="sm"
                onClick={() => {
                  invalidate();
                  toast.success("Données actualisées");
                }}
              >
                <RefreshCw className="size-3.5" /> Actualiser
              </Button>
              <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface/70 px-3.5 py-2">
                <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary-glow">
                  <Crown className="size-4" />
                </span>
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-foreground">{data.currentAdmin?.display_name ?? "Admin"}</div>
                  <div className="font-mono text-[10px] text-success">Session vérifiée</div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="panel flex items-center justify-between gap-3 p-4 sm:p-5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {s.label}
                    </div>
                    <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-foreground">{s.value}</div>
                  </div>
                  <div className={`grid size-10 shrink-0 place-items-center rounded-lg border border-border bg-surface ${s.tone}`}>
                    <Icon className="size-4" />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
            <aside className="panel p-3 lg:sticky lg:top-20">
              <div className="space-y-4">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title}>
                    <div className="px-2.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {group.title}
                    </div>
                    <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = tab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id)}
                            className={
                              "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors " +
                              (active
                                ? "bg-primary text-primary-foreground font-semibold"
                                : "text-muted-foreground hover:bg-surface hover:text-foreground")
                            }
                          >
                            <Icon className="size-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </aside>

            <div className="min-w-0">
          {tab === "actions" && <ActionCenterPanel onNavigate={setTab} onOpenUser={setDetailUser} />}
          {tab === "overview" && <OverviewPanel onOpenUser={setDetailUser} />}
          {tab === "analytics" && <AnalyticsPanel />}

          {tab === "traffic" && <TrafficPanel />}
          {tab === "signups" && <SignupsPanel />}
          {tab === "security" && <SecurityPanel />}
          {tab === "telegram" && <TelegramPanel />}
          {tab === "payments" && <PaymentsPanel />}
          {tab === "apikeys" && <ApiKeysPanel />}
          {tab === "leaderboard" && <LeaderboardPanel />}
          {tab === "maintenance" && <MaintenancePanel />}
          {tab === "announcements" && <AnnouncementsPanel />}
          {tab === "tickets" && <SupportDesk userId={user.id} admin />}
          {tab === "gifts" && <CreditGiftHistory userId={user.id} />}
          {tab === "reviews" && <ReviewsPanel />}

          {tab === "users" && (
            <>
              <div className="panel mt-4 flex flex-wrap items-center gap-3 border-border/40 p-4">
                <div className="relative min-w-[200px] flex-1">
                  <Filter className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={userFilter}
                    onChange={(e) => setUserFilter(e.target.value)}
                    placeholder="Rechercher un compte (email, nom, offre)…"
                    className="h-9 border-border/50 bg-surface/50 pl-9 text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={onlyBanned} onCheckedChange={setOnlyBanned} />
                  Suspendus uniquement
                </label>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">
                  {filteredUsers.length} compte(s)
                </span>
              </div>
              <div className="panel mt-3 overflow-hidden border-border/40 divide-y divide-border/40">
                {filteredUsers.map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    isAdmin={adminIds.has(u.id)}
                    onBan={(banned) => banMutation.mutate({ userId: u.id, banned })}
                    onCredits={(c) => creditsMutation.mutate({ userId: u.id, credits: c })}
                    onRole={(grant) => roleMutation.mutate({ userId: u.id, grant })}
                    onPlan={(plan) => planMutation.mutate({ userId: u.id, plan })}
                    onLimit={(dailyLimit) => planMutation.mutate({ userId: u.id, dailyLimit })}
                    onOpen={() => setDetailUser(u.id)}
                    onGift={() => setGiftUser({ id: u.id, name: u.display_name || "Membre LookupDB" })}

                  />
                ))}
                {filteredUsers.length === 0 && (
                  <div className="p-10 text-center text-sm text-muted-foreground">Aucun compte correspondant.</div>
                )}
              </div>
            </>
          )}

          {tab === "connectors" && <ConnectorsPanel />}
          {tab === "discord-v2" && <DiscordV2AdminPanel key={user.id} userId={user.id} />}



          {tab === "sources" && (
            <div className="panel mt-4 overflow-hidden border-border/40 divide-y divide-border/40">
              {data.sources.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface/30">
                  <div className="flex items-center gap-4">
                    <div className="flex size-9 items-center justify-center rounded-lg border border-border/50 bg-surface/50">
                      <Database className="size-4 text-muted-foreground" />
                    </div>
                    <div>
                      <div className="text-sm font-bold tracking-tight">{s.name}</div>
                      <div className="font-mono text-[10px] text-muted-foreground uppercase tracking-tight">
                        {s.category} • {Number(s.entries_count ?? 0).toLocaleString("fr-FR")} entrées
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
            <>
              <div className="panel mt-4 flex items-center gap-3 border-border/40 p-4">
                <div className="relative flex-1">
                  <Filter className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    placeholder="Filtrer par requête, module ou utilisateur…"
                    className="h-9 border-border/50 bg-surface/50 pl-9 text-xs"
                  />
                </div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">
                  {filteredLogs.length} évènement(s)
                </span>
              </div>
              <div className="panel mt-3 overflow-hidden border-border/40">
                <div className="hidden grid-cols-6 border-b border-border/40 bg-surface/50 px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground sm:grid">
                  <div className="col-span-2 flex items-center gap-2"><Search className="size-3" /> Requête</div>
                  <div>Type</div>
                  <div>Utilisateur</div>
                  <div>Résultats</div>
                  <div className="text-right flex items-center justify-end gap-2"><Clock className="size-3" /> Date</div>
                </div>
                <div className="divide-y divide-border/40">
                  {filteredLogs.map((l) => (
                    <div key={l.id} className="flex flex-col gap-2 px-6 py-4 text-sm transition-colors hover:bg-surface/30 sm:grid sm:grid-cols-6 sm:items-center sm:gap-4">
                      <div className="col-span-2 font-mono text-xs font-semibold text-primary-glow truncate">
                        {l.query}
                      </div>
                      <div className="flex items-center sm:block">
                        <span className="rounded bg-surface-lighter px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:bg-transparent sm:p-0">
                          {l.search_type}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground truncate">
                        <UserIcon className="size-3 shrink-0" />
                        <span>{l.actorName}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {l.result_count} <span className="opacity-60">trouvés</span>
                      </div>
                      <div className="text-right text-[10px] text-muted-foreground/60 sm:text-xs">
                        {formatDistanceToNow(new Date(l.created_at), { addSuffix: true, locale: fr })}
                      </div>
                    </div>
                  ))}
                </div>
                {filteredLogs.length === 0 && (
                  <div className="p-12 text-center">
                    <Activity className="mx-auto mb-3 size-8 text-muted-foreground/20" />
                    <p className="text-sm text-muted-foreground">Aucun évènement correspondant.</p>
                  </div>
                )}
              </div>
            </>
          )}
            </div>
          </div>

          <UserDetailDialog userId={detailUser} onClose={() => setDetailUser(null)} />
          {giftUser && <CreditGiftDialog key={giftUser.id} recipientId={giftUser.id} name={giftUser.name} onClose={() => setGiftUser(null)} />}
        </div>

      </div>
    </div>
  );
}

function UserRow({
  user,
  isAdmin,
  onBan,
  onCredits,
  onRole,
  onPlan,
  onLimit,
  onOpen,
  onGift,

}: {
  user: {
    id: string;
    email: string | null;
    display_name: string | null;
    credits: number;
    banned: boolean;
    plan: string;
    daily_limit: number;
  };
  isAdmin: boolean;
  onBan: (banned: boolean) => void;
  onCredits: (credits: number) => void;
  onRole: (grant: boolean) => void;
  onPlan: (plan: string) => void;
  onLimit: (dailyLimit: number) => void;
  onOpen: () => void;
  onGift: () => void;

}) {
  const [value, setValue] = useState(String(user.credits));
  const [limit, setLimit] = useState(String(user.daily_limit));

  return (
    <div className="flex flex-col gap-5 px-6 py-5 transition-colors hover:bg-surface/30 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <div className={`flex size-10 shrink-0 items-center justify-center rounded-full border ${user.banned ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-border/50 bg-surface/50 text-muted-foreground'}`}>
          <UserIcon className="size-5" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold tracking-tight">
            <button type="button" onClick={onOpen} className="hover:text-primary-glow">
              {user.display_name || (user.email ? user.email.split("@")[0] : "Anonyme")}
            </button>

            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-primary-glow">
                <Crown className="size-2.5" /> Admin
              </span>
            )}
            {user.banned && (
              <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-destructive">
                Suspendu
              </span>
            )}
          </div>
          <div className="truncate font-mono text-[10px] text-muted-foreground/70">{user.email ?? user.id}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="surface" size="sm" disabled={user.banned} onClick={onGift}><Coins className="size-4" />Offrir</Button>
        <select
          value={user.plan}
          onChange={(e) => onPlan(e.target.value)}
          className="h-9 rounded-md border border-border/50 bg-surface/50 px-2 text-xs capitalize outline-none"
          aria-label="Offre"
        >
          {PLANS.map((p) => (
            <option key={p} value={p} className="bg-surface">
              {p}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <Input
            value={limit}
            onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))}
            onBlur={() => Number(limit) !== user.daily_limit && onLimit(Number(limit || 0))}
            className="h-9 w-16 border-border/50 bg-surface/50 text-center font-mono text-xs"
            aria-label="Limite journalière"
          />
          <span className="text-[10px] uppercase text-muted-foreground">/jour</span>
        </div>

        <div className="flex items-center gap-1">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
            className="h-9 w-20 border-border/50 bg-surface/50 text-center font-mono text-xs"
            aria-label="Crédits"
          />
          <Button
            variant="surface"
            size="sm"
            className="h-9 text-[10px] font-bold uppercase tracking-wider"
            onClick={() => onCredits(Number(value || 0))}
          >
            Créditer
          </Button>
        </div>

        <Button
          variant="surface"
          size="sm"
          className="h-9 text-[10px] font-bold uppercase tracking-wider"
          onClick={() => onRole(!isAdmin)}
        >
          {isAdmin ? "Retirer admin" : "Promouvoir"}
        </Button>

        <Button
          variant={user.banned ? "surface" : "destructive"}
          size="sm"
          className="h-9 text-[10px] font-bold uppercase tracking-wider"
          onClick={() => onBan(!user.banned)}
        >
          {user.banned ? "Réactiver" : "Suspendre"}
        </Button>
      </div>

    </div>
  );
}
